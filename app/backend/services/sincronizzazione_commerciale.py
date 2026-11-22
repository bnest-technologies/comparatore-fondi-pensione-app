"""
Il giro di sincronizzazione commerciale, dalla lettura alla pubblicazione.

Un giro fa tre cose, in questo ordine e solo in questo ordine:

  1. legge per intero diritti e rinnovi dalla stessa fotografia;
  2. solo se la lettura e completa, sostituisce il dataset locale;
  3. annota l'esito, riuscito o fallito.

Se la lettura si interrompe, il dataset locale resta quello di prima: meglio un
elenco vecchio di un quarto d'ora che un elenco mutilato. L'errore finisce
nell'annotazione, cosi si vede da fuori che l'ultimo giro non e andato.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from backend.config.commerciale import ConfigCommerciale, get_config_commerciale
from backend.repositories.commerciale_repository import DepositoCommerciale
from backend.services.commerciale_service import (
    ErroreCommerciale,
    Scansione,
    scansione_completa,
)

logger = logging.getLogger(__name__)


async def sincronizza(
    config: Optional[ConfigCommerciale] = None,
    deposito: Optional[DepositoCommerciale] = None,
) -> Dict[str, Any]:
    """
    Esegue un giro completo e restituisce il riepilogo dell'esito.

    Solleva ErroreCommerciale se la lettura non e andata a buon fine: in quel
    caso niente viene sostituito.
    """
    config = config or get_config_commerciale()
    deposito = deposito or DepositoCommerciale()
    iniziato_il = datetime.now(timezone.utc)

    try:
        scansione: Scansione = await scansione_completa(config)
    except ErroreCommerciale as exc:
        logger.error(
            "Sincronizzazione commerciale non riuscita (%s): %s", exc.codice, exc.motivo)
        await _annota_errore(deposito, exc, iniziato_il)
        raise

    if not deposito.disponibile:
        raise ErroreCommerciale(
            "Deposito locale non disponibile: non pubblico la scansione",
            codice="deposito_non_disponibile")

    esito_diritti = await deposito.sostituisci_diritti(
        scansione.diritti, scansione.snapshot_id, iniziato_il)
    esito_rinnovi = await deposito.sostituisci_rinnovi(
        scansione.rinnovi, scansione.snapshot_id, iniziato_il)

    riepilogo: Dict[str, Any] = {
        "esito": "riuscito",
        "fotografia": scansione.snapshot_id,
        "as_of": scansione.as_of,
        "iniziato_il": iniziato_il.isoformat(),
        "pagine": scansione.pagine,
        "diritti": len(scansione.diritti),
        "diritti_autorizzati_ora": len(scansione.autorizzati_ora),
        "diritti_rimossi": esito_diritti["rimossi"],
        "rinnovi": len(scansione.rinnovi),
        "rinnovi_rimossi": esito_rinnovi["rimossi"],
        "errore": None,
    }
    await deposito.scrivi_stato(riepilogo)
    logger.info(
        "Sincronizzazione commerciale riuscita: %d diritti (%d validi ora), %d rinnovi, "
        "%d righe rimosse",
        riepilogo["diritti"], riepilogo["diritti_autorizzati_ora"], riepilogo["rinnovi"],
        esito_diritti["rimossi"] + esito_rinnovi["rimossi"],
    )
    return riepilogo


async def _annota_errore(
    deposito: DepositoCommerciale, exc: ErroreCommerciale, iniziato_il: datetime
) -> None:
    """Registra il fallimento senza toccare i dati gia pubblicati."""
    if not deposito.disponibile:
        return
    try:
        precedente = await deposito.leggi_stato() or {}
        await deposito.scrivi_stato({
            "esito": "fallito",
            "errore": {"codice": exc.codice, "motivo": exc.motivo},
            "iniziato_il": iniziato_il.isoformat(),
            # Si conserva il riferimento all'ultimo giro andato a buon fine, per
            # sapere a quando risale il dataset che resta pubblicato.
            "ultimo_riuscito": precedente.get("ultimo_riuscito") or (
                {
                    "fotografia": precedente.get("fotografia"),
                    "as_of": precedente.get("as_of"),
                    "iniziato_il": precedente.get("iniziato_il"),
                } if precedente.get("esito") == "riuscito" else None
            ),
        })
    except Exception:  # noqa: BLE001 - l'annotazione non deve mai mascherare l'errore vero
        logger.exception("Non riesco ad annotare l'esito della sincronizzazione")
