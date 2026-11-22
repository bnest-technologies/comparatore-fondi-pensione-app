"""
Test del giro di sincronizzazione commerciale.

La regola che conta: una lettura incompleta non deve mai arrivare a toccare il
dataset locale. Meglio un elenco vecchio di un quarto d'ora che un elenco a cui
mancano abbonati veri.

Eseguire: pytest tests/services/test_sincronizzazione_commerciale.py
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

import pytest

from backend.config.commerciale import ConfigCommerciale
from backend.services import sincronizzazione_commerciale
from backend.services.commerciale_service import ErroreCommerciale, Scansione
from backend.services.sincronizzazione_commerciale import sincronizza


class DepositoFinto:
    """Deposito in memoria, per vedere cosa viene scritto e cosa no."""

    def __init__(self, disponibile: bool = True) -> None:
        self.disponibile = disponibile
        self.diritti: Optional[List[Dict[str, Any]]] = None
        self.rinnovi: Optional[List[Dict[str, Any]]] = None
        self.stato: Optional[Dict[str, Any]] = None

    async def sostituisci_diritti(self, righe, fotografia, letto_il=None):
        self.diritti = list(righe)
        return {"scritti": len(righe), "rimossi": 2}

    async def sostituisci_rinnovi(self, righe, fotografia, letto_il=None):
        self.rinnovi = list(righe)
        return {"scritti": len(righe), "rimossi": 0}

    async def scrivi_stato(self, stato):
        self.stato = dict(stato)

    async def leggi_stato(self):
        return self.stato


def _config() -> ConfigCommerciale:
    return ConfigCommerciale(
        enabled=True, base_url="https://esempio.invalid/api", api_key="k")


def _riga(id_riga: str, autorizzata: bool = True) -> Dict[str, Any]:
    return {
        "id": id_riga,
        "authorized": autorizzata,
        "starts_at": "2026-01-01T00:00:00+00:00",
        "ends_at": "2099-01-01T00:00:00+00:00",
    }


@pytest.mark.asyncio
async def test_giro_riuscito_pubblica_e_annota(monkeypatch):
    scansione = Scansione(
        snapshot_id="foto-1", as_of="2026-11-10T10:00:00+00:00",
        diritti=[_riga("d1"), _riga("d2", autorizzata=False)],
        rinnovi=[_riga("r1")], pagine=3)

    async def _finta(config=None):
        return scansione

    monkeypatch.setattr(sincronizzazione_commerciale, "scansione_completa", _finta)
    deposito = DepositoFinto()
    riepilogo = await sincronizza(_config(), deposito)

    assert riepilogo["esito"] == "riuscito"
    assert riepilogo["diritti"] == 2
    assert riepilogo["diritti_autorizzati_ora"] == 1
    assert riepilogo["fotografia"] == "foto-1"
    assert [r["id"] for r in deposito.diritti] == ["d1", "d2"]
    assert [r["id"] for r in deposito.rinnovi] == ["r1"]
    assert deposito.stato["esito"] == "riuscito"


@pytest.mark.asyncio
async def test_lettura_fallita_non_tocca_i_dati(monkeypatch):
    """Il cuore della faccenda: niente scansione, niente sostituzione."""
    async def _finta(config=None):
        raise ErroreCommerciale("fotografia scaduta", codice="fotografia_scaduta")

    monkeypatch.setattr(sincronizzazione_commerciale, "scansione_completa", _finta)
    deposito = DepositoFinto()

    with pytest.raises(ErroreCommerciale):
        await sincronizza(_config(), deposito)

    assert deposito.diritti is None
    assert deposito.rinnovi is None
    assert deposito.stato["esito"] == "fallito"
    assert deposito.stato["errore"]["codice"] == "fotografia_scaduta"


@pytest.mark.asyncio
async def test_il_fallimento_ricorda_l_ultimo_giro_riuscito(monkeypatch):
    scansione = Scansione(snapshot_id="foto-1", as_of="ieri", diritti=[_riga("d1")])

    async def _ok(config=None):
        return scansione

    async def _ko(config=None):
        raise ErroreCommerciale("niente rete", codice="servizio_non_disponibile")

    deposito = DepositoFinto()
    monkeypatch.setattr(sincronizzazione_commerciale, "scansione_completa", _ok)
    await sincronizza(_config(), deposito)

    monkeypatch.setattr(sincronizzazione_commerciale, "scansione_completa", _ko)
    with pytest.raises(ErroreCommerciale):
        await sincronizza(_config(), deposito)

    assert deposito.stato["esito"] == "fallito"
    assert deposito.stato["ultimo_riuscito"]["fotografia"] == "foto-1"
    # i dati pubblicati dal giro precedente sono ancora quelli
    assert [r["id"] for r in deposito.diritti] == ["d1"]


@pytest.mark.asyncio
async def test_senza_deposito_non_si_dichiara_riuscito(monkeypatch):
    async def _finta(config=None):
        return Scansione(snapshot_id="foto-1", as_of="oggi", diritti=[_riga("d1")])

    monkeypatch.setattr(sincronizzazione_commerciale, "scansione_completa", _finta)
    with pytest.raises(ErroreCommerciale) as errore:
        await sincronizza(_config(), DepositoFinto(disponibile=False))
    assert errore.value.codice == "deposito_non_disponibile"
