"""
Lettura delle API commerciali di PrevidenzaPro.

Il fornitore espone due dataset in sola lettura:

    GET <base>/entitlements   chi ha diritto al comparatore, adesso
    GET <base>/renewals       lo storico dei periodi acquisiti

Il contratto e a sostituzione completa. A ogni giro si rilegge tutto dentro una
sola "fotografia" (snapshot) coerente: la prima richiesta la crea, le pagine
successive la rileggono seguendo `meta.next_cursor`, e lo stesso token
`meta.snapshot` permette di leggere il secondo dataset dalla stessa fotografia.

Regole del contratto che qui vengono rispettate alla lettera:

  * i filtri e il `limit` non cambiano mai dentro una scansione;
  * `snapshot_id`, `as_of` e `total` devono restare identici su tutte le pagine:
    se cambiano, la fotografia non e piu quella e la scansione e da buttare;
  * la scansione vale solo se `complete=true`, `next_cursor=null` e il numero di
    id univoci raccolti coincide con `total`. Altrimenti non si pubblica niente;
  * un 410 significa fotografia scaduta: si ricomincia da zero al giro dopo, non
    si prosegue con un vecchio cursore;
  * mai dedurre un diritto da una riga vecchia: `ends_at` va rispettata anche se
    una sincronizzazione fallisce.

Il segreto non viene mai scritto nei log, ne in chiaro ne mascherato, e nemmeno
il contenuto commerciale: si registrano solo conteggi e identificativi della
fotografia.
"""
from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

from backend.config.commerciale import ConfigCommerciale, get_config_commerciale

logger = logging.getLogger(__name__)

DATASET_DIRITTI = "entitlements"
DATASET_RINNOVI = "renewals"


class ErroreCommerciale(Exception):
    """Errore della sincronizzazione commerciale, con un codice stabile."""

    def __init__(self, motivo: str, codice: str = "errore_commerciale") -> None:
        super().__init__(motivo)
        self.motivo = motivo
        self.codice = codice


# Errori che non ha senso ritentare subito: la richiesta e sbagliata o non
# autorizzata, e insistere non la rende valida.
CODICI_DEFINITIVI = {
    "credenziale_rifiutata",
    "scope_non_autorizzato",
    "parametri_non_validi",
    "fotografia_scaduta",
}


@dataclass
class Scansione:
    """Esito di una lettura completa, pronto da pubblicare."""

    snapshot_id: str
    as_of: str
    diritti: List[Dict[str, Any]] = field(default_factory=list)
    rinnovi: List[Dict[str, Any]] = field(default_factory=list)
    pagine: int = 0

    @property
    def autorizzati_ora(self) -> List[Dict[str, Any]]:
        """Le righe che autorizzano l'accesso in questo istante."""
        adesso = datetime.now(timezone.utc)
        return [r for r in self.diritti if diritto_valido(r, adesso)]


def _istante(valore: Any) -> Optional[datetime]:
    """Legge una data ISO 8601 con fuso. Senza fuso la si considera UTC."""
    if not isinstance(valore, str) or not valore.strip():
        return None
    try:
        letta = datetime.fromisoformat(valore.strip().replace("Z", "+00:00"))
    except ValueError:
        return None
    if letta.tzinfo is None:
        letta = letta.replace(tzinfo=timezone.utc)
    return letta


def diritto_valido(riga: Dict[str, Any], adesso: Optional[datetime] = None) -> bool:
    """
    Vero se la riga autorizza l'accesso nell'istante indicato.

    Non basta `authorized=true`, e non basta nemmeno lo stato `active`: il
    contratto chiede sempre `starts_at <= istante < ends_at`. Una riga priva di
    decorrenza o di scadenza leggibile non autorizza: preferiamo negare che
    concedere un accesso su un dato che non sappiamo interpretare.
    """
    if riga.get("authorized") is not True:
        return False
    adesso = adesso or datetime.now(timezone.utc)
    inizio = _istante(riga.get("starts_at"))
    fine = _istante(riga.get("ends_at"))
    if inizio is None or fine is None:
        return False
    return inizio <= adesso < fine


def _controlla_risposta(risposta: httpx.Response) -> None:
    """Traduce lo stato HTTP del fornitore in un errore nostro."""
    codice = risposta.status_code
    if codice == 200:
        return
    if codice == 401:
        raise ErroreCommerciale(
            "Chiave rifiutata da PrevidenzaPro", codice="credenziale_rifiutata")
    if codice == 403:
        raise ErroreCommerciale(
            "Software o scope non autorizzato per la nostra chiave",
            codice="scope_non_autorizzato")
    if codice == 410:
        raise ErroreCommerciale(
            "Fotografia scaduta: la scansione va rifatta da zero",
            codice="fotografia_scaduta")
    if codice == 422:
        raise ErroreCommerciale(
            "Parametri rifiutati dal fornitore", codice="parametri_non_validi")
    if codice == 429:
        attesa = risposta.headers.get("Retry-After") or "?"
        raise ErroreCommerciale(
            f"Limite di richieste raggiunto (Retry-After: {attesa})",
            codice="limite_richieste")
    if codice >= 500:
        raise ErroreCommerciale(
            f"Fornitore non disponibile (HTTP {codice})",
            codice="servizio_non_disponibile")
    raise ErroreCommerciale(f"Risposta inattesa dal fornitore (HTTP {codice})")


async def _leggi_pagina(
    client: httpx.AsyncClient,
    config: ConfigCommerciale,
    dataset: str,
    parametri: Dict[str, Any],
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Scarica una pagina, ritentando solo gli errori che vale la pena ritentare.

    Un 4xx di merito (chiave, scope, parametri, fotografia scaduta) non viene
    ripetuto: la richiesta non diventa valida insistendo.
    """
    ultimo: Optional[ErroreCommerciale] = None
    for tentativo in range(1, config.tentativi + 1):
        try:
            risposta = await client.get(config.url(dataset), params=parametri)
            _controlla_risposta(risposta)
            corpo = risposta.json()
        except ErroreCommerciale as exc:
            if exc.codice in CODICI_DEFINITIVI:
                raise
            ultimo = exc
        except httpx.HTTPError as exc:
            ultimo = ErroreCommerciale(
                f"Errore di rete verso il fornitore: {exc.__class__.__name__}",
                codice="servizio_non_disponibile")
        except ValueError:
            ultimo = ErroreCommerciale(
                "Il fornitore ha risposto con un corpo non JSON",
                codice="risposta_non_valida")
        else:
            if not isinstance(corpo, dict):
                raise ErroreCommerciale(
                    "Risposta senza oggetto radice", codice="risposta_non_valida")
            dati = corpo.get("data")
            meta = corpo.get("meta")
            if not isinstance(dati, list) or not isinstance(meta, dict):
                raise ErroreCommerciale(
                    "Risposta priva di 'data' o 'meta'", codice="risposta_non_valida")
            return dati, meta

        if tentativo < config.tentativi:
            await asyncio.sleep(min(2 ** (tentativo - 1), 8))

    raise ultimo or ErroreCommerciale("Pagina non recuperata")


async def _scansione_dataset(
    client: httpx.AsyncClient,
    config: ConfigCommerciale,
    dataset: str,
    snapshot: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any], int]:
    """
    Legge un dataset per intero, da una sola fotografia.

    Senza `snapshot` la prima richiesta ne crea una nuova; passandolo si rilegge
    quella gia aperta dall'altro dataset, cosi i due elenchi sono coerenti fra
    loro. I filtri e il `limit` restano identici per tutte le pagine, come
    richiede il contratto.
    """
    base: Dict[str, Any] = {"limit": config.limit}
    if config.software_code:
        base["software_code"] = config.software_code
    if snapshot:
        base["snapshot"] = snapshot

    righe: Dict[str, Dict[str, Any]] = {}
    riferimento: Optional[Dict[str, Any]] = None
    ultima: Dict[str, Any] = {}
    cursore: Optional[str] = None
    pagine = 0

    while True:
        parametri = dict(base)
        if cursore:
            # Con un cursore la fotografia e gia individuata: il contratto
            # vieta di passare snapshot e cursor insieme.
            parametri.pop("snapshot", None)
            parametri["cursor"] = cursore

        dati, meta = await _leggi_pagina(client, config, dataset, parametri)
        pagine += 1
        ultima = meta

        if riferimento is None:
            riferimento = meta
            if not meta.get("snapshot_id"):
                raise ErroreCommerciale(
                    "Fotografia senza snapshot_id", codice="risposta_non_valida")
        else:
            for campo in ("snapshot_id", "as_of", "total"):
                if meta.get(campo) != riferimento.get(campo):
                    raise ErroreCommerciale(
                        f"La fotografia e cambiata durante la scansione ({campo})",
                        codice="fotografia_incoerente")

        for riga in dati:
            if not isinstance(riga, dict) or not riga.get("id"):
                raise ErroreCommerciale(
                    "Riga priva di 'id'", codice="risposta_non_valida")
            # Un retry puo riconsegnare la stessa pagina: si deduplica per id.
            righe[str(riga["id"])] = riga

        cursore = meta.get("next_cursor") or None
        if not cursore:
            break
        if pagine >= config.max_pagine:
            raise ErroreCommerciale(
                f"Superato il tetto di {config.max_pagine} pagine su {dataset}",
                codice="troppe_pagine")

    meta_finale = riferimento or {}

    # `complete` si riferisce alla scansione vista dalla pagina corrente: sulle
    # pagine intermedie e false ed e giusto che lo sia. Il contratto chiede di
    # guardarlo quando i cursori sono finiti, cioe sull'ultima pagina.
    if ultima.get("complete") is not True:
        raise ErroreCommerciale(
            f"Scansione di {dataset} dichiarata non completa dal fornitore",
            codice="scansione_incompleta")

    atteso = meta_finale.get("total")
    if isinstance(atteso, int) and atteso != len(righe):
        raise ErroreCommerciale(
            f"Su {dataset} il fornitore dichiara {atteso} righe, ne ho raccolte "
            f"{len(righe)}: non pubblico un dataset parziale",
            codice="scansione_incompleta")

    return list(righe.values()), meta_finale, pagine


async def scansione_completa(
    config: Optional[ConfigCommerciale] = None,
) -> Scansione:
    """
    Legge diritti e rinnovi dalla stessa fotografia.

    Restituisce qualcosa solo se entrambi i dataset sono arrivati interi: a
    valle, chi pubblica puo sostituire il dataset locale senza il rischio di
    cancellare righe per una lettura a meta.
    """
    config = config or get_config_commerciale()
    if not config.configurato:
        raise ErroreCommerciale(
            "Sincronizzazione commerciale non configurata su questo ambiente",
            codice="non_configurato")

    intestazioni = {
        "X-Commercial-Api-Key": config.api_key,
        "Accept": "application/json",
    }

    async with httpx.AsyncClient(
        timeout=config.timeout_seconds, headers=intestazioni, follow_redirects=False
    ) as client:
        diritti, meta, pagine_diritti = await _scansione_dataset(
            client, config, DATASET_DIRITTI)

        # Lo stesso token apre il secondo dataset sulla stessa fotografia: i due
        # elenchi si riferiscono cosi al medesimo istante.
        token = meta.get("snapshot")
        rinnovi, meta_rinnovi, pagine_rinnovi = await _scansione_dataset(
            client, config, DATASET_RINNOVI, snapshot=token if isinstance(token, str) else None)

    if token and meta_rinnovi.get("snapshot_id") != meta.get("snapshot_id"):
        logger.warning(
            "I rinnovi arrivano da una fotografia diversa dai diritti (%s invece di %s)",
            meta_rinnovi.get("snapshot_id"), meta.get("snapshot_id"))

    scansione = Scansione(
        snapshot_id=str(meta.get("snapshot_id") or ""),
        as_of=str(meta.get("as_of") or ""),
        diritti=diritti,
        rinnovi=rinnovi,
        pagine=pagine_diritti + pagine_rinnovi,
    )
    logger.info(
        "Scansione commerciale completa: %d diritti (%d autorizzati ora), %d rinnovi, "
        "%d pagine, fotografia %s del %s",
        len(scansione.diritti), len(scansione.autorizzati_ora), len(scansione.rinnovi),
        scansione.pagine, scansione.snapshot_id, scansione.as_of,
    )
    return scansione
