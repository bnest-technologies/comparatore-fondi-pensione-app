"""
Deposito locale dei dati commerciali di PrevidenzaPro.

Il contratto del fornitore e a sostituzione completa: non esistono tombstone,
quindi una riga che non arriva piu va rimossa anche da noi. Qui la sostituzione
avviene solo a scansione finita e verificata, cosi una lettura interrotta non
cancella niente.

Niente di quello che si scrive qui autorizza da solo un accesso: il diritto va
sempre riletto rispettando `starts_at` e `ends_at`, e il controllo in tempo reale
resta quello dell'SSO.
"""
from __future__ import annotations

import asyncio
import hashlib
import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from google.cloud import firestore

from backend.providers.firestore import get_collection_name, get_firestore_client

logger = logging.getLogger(__name__)

# Firestore accetta al massimo 500 operazioni per batch: si sta sotto con un
# margine, perche ogni riga e una sola operazione ma le cancellazioni si
# sommano nello stesso giro.
OPERAZIONI_PER_BATCH = 400

CHIAVE_STATO = "commerciale"


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _firestore_attivo() -> bool:
    return os.getenv("APP_FIRESTORE_ENABLED", "true").lower() in ("true", "1", "yes")


def _id_documento(id_origine: str) -> str:
    """
    Identificativo di documento derivato dall'id del fornitore.

    Gli id del fornitore sono opachi e possono essere lunghi (`bundle:<hash>:<uuid>`):
    l'impronta li rende di lunghezza fissa e sicuri come nome di documento, e
    l'id originale resta comunque dentro al documento.
    """
    return hashlib.sha256(id_origine.encode("utf-8")).hexdigest()


class DepositoCommerciale:
    """Accesso alle collezioni dei diritti e dei rinnovi."""

    def __init__(self, client: Optional[firestore.Client] = None) -> None:
        if not _firestore_attivo():
            self._client = None
            return
        self._client = client or get_firestore_client()

    @property
    def disponibile(self) -> bool:
        return self._client is not None

    def _collezione(self, chiave: str, default: str):
        assert self._client is not None
        return self._client.collection(get_collection_name(chiave, default))

    def _collezione_diritti(self):
        return self._collezione("diritti_commerciali", "diritti_commerciali")

    def _collezione_rinnovi(self):
        return self._collezione("rinnovi_commerciali", "rinnovi_commerciali")

    def _documento_stato(self):
        assert self._client is not None
        return self._collezione(
            "stato_sincronizzazioni", "stato_sincronizzazioni").document(CHIAVE_STATO)

    # ------------------------------------------------------------------ #
    # Scrittura
    # ------------------------------------------------------------------ #

    def _sostituisci_sincrono(self, collezione, righe: List[Dict[str, Any]],
                              fotografia: str, letto_il: datetime) -> Dict[str, int]:
        """
        Allinea la collezione all'elenco ricevuto: scrive tutto e cancella il resto.

        Firestore non ha transazioni su interi insiemi di questa dimensione, per
        cui la sostituzione e a batch. L'ordine conta: prima si scrive quello che
        c'e, poi si cancella quello che non c'e piu. Cosi, se qualcosa va storto a
        meta, il peggio che resta e una riga vecchia in piu, non un diritto
        mancante.
        """
        presenti: Dict[str, Dict[str, Any]] = {}
        for riga in righe:
            id_origine = str(riga.get("id") or "")
            if not id_origine:
                continue
            presenti[_id_documento(id_origine)] = riga

        esistenti = {d.id for d in collezione.select([]).stream()}

        scritti = 0
        batch = self._client.batch()  # type: ignore[union-attr]
        operazioni = 0
        for id_doc, riga in presenti.items():
            documento = dict(riga)
            documento["_fotografia"] = fotografia
            documento["_letto_il"] = letto_il
            batch.set(collezione.document(id_doc), documento)
            operazioni += 1
            scritti += 1
            if operazioni >= OPERAZIONI_PER_BATCH:
                batch.commit()
                batch = self._client.batch()  # type: ignore[union-attr]
                operazioni = 0
        if operazioni:
            batch.commit()

        da_rimuovere = esistenti - set(presenti)
        rimossi = 0
        batch = self._client.batch()  # type: ignore[union-attr]
        operazioni = 0
        for id_doc in da_rimuovere:
            batch.delete(collezione.document(id_doc))
            operazioni += 1
            rimossi += 1
            if operazioni >= OPERAZIONI_PER_BATCH:
                batch.commit()
                batch = self._client.batch()  # type: ignore[union-attr]
                operazioni = 0
        if operazioni:
            batch.commit()

        return {"scritti": scritti, "rimossi": rimossi}

    async def sostituisci_diritti(self, righe: List[Dict[str, Any]], fotografia: str,
                                  letto_il: Optional[datetime] = None) -> Dict[str, int]:
        if not self.disponibile:
            raise RuntimeError("Firestore non disponibile")
        return await asyncio.to_thread(
            self._sostituisci_sincrono, self._collezione_diritti(), righe,
            fotografia, letto_il or _utcnow())

    async def sostituisci_rinnovi(self, righe: List[Dict[str, Any]], fotografia: str,
                                  letto_il: Optional[datetime] = None) -> Dict[str, int]:
        if not self.disponibile:
            raise RuntimeError("Firestore non disponibile")
        return await asyncio.to_thread(
            self._sostituisci_sincrono, self._collezione_rinnovi(), righe,
            fotografia, letto_il or _utcnow())

    async def scrivi_stato(self, stato: Dict[str, Any]) -> None:
        if not self.disponibile:
            raise RuntimeError("Firestore non disponibile")
        documento = dict(stato)
        documento["aggiornato_il"] = _utcnow()
        await asyncio.to_thread(lambda: self._documento_stato().set(documento))

    # ------------------------------------------------------------------ #
    # Lettura
    # ------------------------------------------------------------------ #

    def _elenco_sincrono(self, collezione, limite: int) -> List[Dict[str, Any]]:
        righe = []
        for documento in collezione.limit(limite).stream():
            dato = documento.to_dict() or {}
            for campo in ("_letto_il",):
                if isinstance(dato.get(campo), datetime):
                    dato[campo] = dato[campo].isoformat()
            righe.append(dato)
        return righe

    async def elenco_diritti(self, limite: int = 1000) -> List[Dict[str, Any]]:
        if not self.disponibile:
            return []
        return await asyncio.to_thread(
            self._elenco_sincrono, self._collezione_diritti(), limite)

    async def elenco_rinnovi(self, limite: int = 1000) -> List[Dict[str, Any]]:
        if not self.disponibile:
            return []
        return await asyncio.to_thread(
            self._elenco_sincrono, self._collezione_rinnovi(), limite)

    async def leggi_stato(self) -> Optional[Dict[str, Any]]:
        if not self.disponibile:
            return None

        def _leggi():
            istantanea = self._documento_stato().get()
            dato = istantanea.to_dict()
            if not dato:
                return None
            for campo, valore in list(dato.items()):
                if isinstance(valore, datetime):
                    dato[campo] = valore.isoformat()
            return dato

        return await asyncio.to_thread(_leggi)
