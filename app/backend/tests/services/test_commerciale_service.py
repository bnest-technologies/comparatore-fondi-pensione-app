"""
Test della lettura delle API commerciali di PrevidenzaPro.

Qui il rischio non e l'accesso abusivo ma il dato sbagliato: una scansione letta
a meta che cancella abbonati veri, o una riga scaduta che continua ad autorizzare.
Per questo si controlla soprattutto cosa viene rifiutato, e che in caso di dubbio
non si pubblichi niente.

Eseguire: pytest tests/services/test_commerciale_service.py
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import httpx
import pytest

from backend.config.commerciale import ConfigCommerciale
from backend.services import commerciale_service
from backend.services.commerciale_service import (
    ErroreCommerciale,
    diritto_valido,
    scansione_completa,
)

BASE = "https://staging.previdenzapro.it/api/v1/integrations/commercial"
CHIAVE = "chiave-di-prova"


def _config(**extra: Any) -> ConfigCommerciale:
    parametri: Dict[str, Any] = {
        "enabled": True,
        "base_url": BASE,
        "api_key": CHIAVE,
        "limit": 2,
        "timeout_seconds": 5,
        "tentativi": 2,
    }
    parametri.update(extra)
    return ConfigCommerciale(**parametri)


def _riga(id_riga: str, **extra: Any) -> Dict[str, Any]:
    riga = {
        "id": id_riga,
        "consultant_id": "c-" + id_riga,
        "software_code": "comparatore-fondi-pensione",
        "authorized": True,
        "status": "active",
        "starts_at": "2026-01-01T00:00:00+00:00",
        "ends_at": "2099-01-01T00:00:00+00:00",
    }
    riga.update(extra)
    return riga


def _meta(total: int, next_cursor: Optional[str] = None, **extra: Any) -> Dict[str, Any]:
    meta = {
        "mode": "full_replace",
        "snapshot_id": "foto-1",
        "as_of": "2026-11-10T10:00:00+00:00",
        "snapshot": "token-opaco",
        "total": total,
        "complete": True,
        "next_cursor": next_cursor,
    }
    meta.update(extra)
    return meta


def _installa(monkeypatch: pytest.MonkeyPatch, gestore) -> List[httpx.Request]:
    """Sostituisce il client HTTP con un trasporto finto e registra le chiamate."""
    chiamate: List[httpx.Request] = []

    def _gestore(richiesta: httpx.Request) -> httpx.Response:
        chiamate.append(richiesta)
        return gestore(richiesta)

    originale = httpx.AsyncClient

    def _fabbrica(*args: Any, **kwargs: Any):
        kwargs["transport"] = httpx.MockTransport(_gestore)
        return originale(*args, **kwargs)

    monkeypatch.setattr(commerciale_service.httpx, "AsyncClient", _fabbrica)
    return chiamate


# --------------------------------------------------------------------------- #
# diritto_valido: la finestra di validita non e negoziabile
# --------------------------------------------------------------------------- #


def test_diritto_valido_dentro_la_finestra():
    assert diritto_valido(_riga("a")) is True


def test_diritto_non_autorizzato_non_vale():
    assert diritto_valido(_riga("a", authorized=False)) is False


def test_stato_active_non_basta_senza_authorized():
    """Il contratto e esplicito: la sola etichetta `active` non autorizza."""
    riga = _riga("a", status="active")
    riga.pop("authorized")
    assert diritto_valido(riga) is False


@pytest.mark.parametrize("inizio, fine", [
    ("2099-01-01T00:00:00+00:00", "2099-02-01T00:00:00+00:00"),  # non ancora iniziato
    ("2020-01-01T00:00:00+00:00", "2020-02-01T00:00:00+00:00"),  # gia finito
])
def test_fuori_dalla_finestra_non_vale(inizio, fine):
    assert diritto_valido(_riga("a", starts_at=inizio, ends_at=fine)) is False


@pytest.mark.parametrize("campo, valore", [
    ("starts_at", None),
    ("ends_at", None),
    ("ends_at", "quando sara"),
    ("starts_at", ""),
])
def test_date_illeggibili_non_autorizzano(campo, valore):
    """Su una data che non sappiamo leggere si nega: non si tira a indovinare."""
    assert diritto_valido(_riga("a", **{campo: valore})) is False


def test_scadenza_al_secondo_esatto_non_autorizza():
    """La finestra e inizio incluso, fine esclusa."""
    adesso = datetime.now(timezone.utc)
    riga = _riga("a", starts_at=(adesso - timedelta(days=1)).isoformat(),
                 ends_at=adesso.isoformat())
    assert diritto_valido(riga, adesso) is False


# --------------------------------------------------------------------------- #
# Scansione: si pubblica solo quello che e arrivato intero
# --------------------------------------------------------------------------- #


@pytest.mark.asyncio
async def test_scansione_su_piu_pagine(monkeypatch):
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        cursore = richiesta.url.params.get("cursor")
        if richiesta.url.path.endswith("entitlements"):
            if not cursore:
                return httpx.Response(200, json={
                    "data": [_riga("d1"), _riga("d2")],
                    "meta": _meta(3, next_cursor="c2")})
            return httpx.Response(200, json={
                "data": [_riga("d3")], "meta": _meta(3)})
        return httpx.Response(200, json={"data": [_riga("r1")], "meta": _meta(1)})

    chiamate = _installa(monkeypatch, gestore)
    scansione = await scansione_completa(_config())

    assert [r["id"] for r in scansione.diritti] == ["d1", "d2", "d3"]
    assert len(scansione.rinnovi) == 1
    assert scansione.snapshot_id == "foto-1"
    # la chiave viaggia nell'header giusto, su ogni chiamata
    assert all(c.headers.get("X-Commercial-Api-Key") == CHIAVE for c in chiamate)


@pytest.mark.asyncio
async def test_le_pagine_intermedie_dichiarano_complete_false(monkeypatch):
    """
    Com'e fatto davvero il fornitore: `complete` descrive la scansione vista
    dalla pagina corrente, quindi sulle pagine intermedie e false. Va guardato
    sull'ultima pagina, non sulla prima, altrimenti nessuna scansione paginata
    verrebbe mai pubblicata.
    """
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        if richiesta.url.path.endswith("renewals"):
            return httpx.Response(200, json={"data": [], "meta": _meta(0)})
        if not richiesta.url.params.get("cursor"):
            return httpx.Response(200, json={
                "data": [_riga("d1")],
                "meta": _meta(2, next_cursor="c2", complete=False)})
        return httpx.Response(200, json={"data": [_riga("d2")], "meta": _meta(2)})

    _installa(monkeypatch, gestore)
    scansione = await scansione_completa(_config())
    assert [r["id"] for r in scansione.diritti] == ["d1", "d2"]


@pytest.mark.asyncio
async def test_i_rinnovi_usano_la_stessa_fotografia(monkeypatch):
    """Il token snapshot del primo dataset apre il secondo sullo stesso istante."""
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        if richiesta.url.path.endswith("entitlements"):
            return httpx.Response(200, json={"data": [_riga("d1")], "meta": _meta(1)})
        assert richiesta.url.params.get("snapshot") == "token-opaco"
        return httpx.Response(200, json={"data": [], "meta": _meta(0)})

    _installa(monkeypatch, gestore)
    scansione = await scansione_completa(_config())
    assert scansione.rinnovi == []


@pytest.mark.asyncio
async def test_cursore_e_snapshot_non_viaggiano_insieme(monkeypatch):
    """Il contratto li vieta nella stessa richiesta."""
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        parametri = richiesta.url.params
        assert not (parametri.get("cursor") and parametri.get("snapshot"))
        if richiesta.url.path.endswith("entitlements"):
            return httpx.Response(200, json={"data": [_riga("d1")], "meta": _meta(1)})
        if not parametri.get("cursor"):
            return httpx.Response(200, json={
                "data": [_riga("r1")], "meta": _meta(2, next_cursor="c2")})
        return httpx.Response(200, json={"data": [_riga("r2")], "meta": _meta(2)})

    _installa(monkeypatch, gestore)
    scansione = await scansione_completa(_config())
    assert len(scansione.rinnovi) == 2


@pytest.mark.asyncio
async def test_un_retry_che_ripete_la_pagina_non_duplica(monkeypatch):
    stato = {"chiamate": 0}

    def gestore(richiesta: httpx.Request) -> httpx.Response:
        if richiesta.url.path.endswith("renewals"):
            return httpx.Response(200, json={"data": [], "meta": _meta(0)})
        stato["chiamate"] += 1
        if stato["chiamate"] == 1:
            return httpx.Response(503, json={"message": "riprova"})
        return httpx.Response(200, json={
            "data": [_riga("d1"), _riga("d1")], "meta": _meta(1)})

    _installa(monkeypatch, gestore)
    scansione = await scansione_completa(_config())
    assert [r["id"] for r in scansione.diritti] == ["d1"]


@pytest.mark.asyncio
async def test_totale_diverso_dalle_righe_raccolte_non_si_pubblica(monkeypatch):
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"data": [_riga("d1")], "meta": _meta(7)})

    _installa(monkeypatch, gestore)
    with pytest.raises(ErroreCommerciale) as errore:
        await scansione_completa(_config())
    assert errore.value.codice == "scansione_incompleta"


@pytest.mark.asyncio
async def test_scansione_non_completa_non_si_pubblica(monkeypatch):
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={
            "data": [_riga("d1")], "meta": _meta(1, complete=False)})

    _installa(monkeypatch, gestore)
    with pytest.raises(ErroreCommerciale) as errore:
        await scansione_completa(_config())
    assert errore.value.codice == "scansione_incompleta"


@pytest.mark.asyncio
async def test_fotografia_cambiata_a_meta_scansione(monkeypatch):
    """Se snapshot_id o as_of cambiano, le pagine non sono piu coerenti fra loro."""
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        if richiesta.url.params.get("cursor"):
            return httpx.Response(200, json={
                "data": [_riga("d2")], "meta": _meta(2, snapshot_id="foto-2")})
        return httpx.Response(200, json={
            "data": [_riga("d1")], "meta": _meta(2, next_cursor="c2")})

    _installa(monkeypatch, gestore)
    with pytest.raises(ErroreCommerciale) as errore:
        await scansione_completa(_config())
    assert errore.value.codice == "fotografia_incoerente"


@pytest.mark.asyncio
@pytest.mark.parametrize("stato, codice", [
    (401, "credenziale_rifiutata"),
    (403, "scope_non_autorizzato"),
    (410, "fotografia_scaduta"),
    (422, "parametri_non_validi"),
    (429, "limite_richieste"),
    (500, "servizio_non_disponibile"),
])
async def test_errori_del_fornitore(monkeypatch, stato, codice):
    _installa(monkeypatch, lambda r: httpx.Response(stato, json={"message": "no"}))
    with pytest.raises(ErroreCommerciale) as errore:
        await scansione_completa(_config(tentativi=1))
    assert errore.value.codice == codice


@pytest.mark.asyncio
async def test_un_quattrocentouno_non_viene_ritentato(monkeypatch):
    """Insistere con una chiave rifiutata non la rende valida."""
    chiamate = _installa(monkeypatch, lambda r: httpx.Response(401, json={"message": "no"}))
    with pytest.raises(ErroreCommerciale):
        await scansione_completa(_config(tentativi=5))
    assert len(chiamate) == 1


@pytest.mark.asyncio
async def test_senza_configurazione_non_si_chiama_nessuno(monkeypatch):
    chiamate = _installa(monkeypatch, lambda r: httpx.Response(200, json={}))
    with pytest.raises(ErroreCommerciale) as errore:
        await scansione_completa(ConfigCommerciale(enabled=False))
    assert errore.value.codice == "non_configurato"
    assert chiamate == []


@pytest.mark.asyncio
async def test_risposta_senza_data_o_meta(monkeypatch):
    _installa(monkeypatch, lambda r: httpx.Response(200, json={"righe": []}))
    with pytest.raises(ErroreCommerciale) as errore:
        await scansione_completa(_config(tentativi=1))
    assert errore.value.codice == "risposta_non_valida"


@pytest.mark.asyncio
async def test_tetto_sulle_pagine(monkeypatch):
    """Un next_cursor che non finisce mai non deve girare all'infinito."""
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={
            "data": [_riga("d%s" % len(richiesta.url.params))],
            "meta": _meta(99, next_cursor="sempre")})

    _installa(monkeypatch, gestore)
    with pytest.raises(ErroreCommerciale) as errore:
        await scansione_completa(_config(max_pagine=3))
    assert errore.value.codice == "troppe_pagine"


@pytest.mark.asyncio
async def test_autorizzati_ora_filtra_le_righe_scadute(monkeypatch):
    def gestore(richiesta: httpx.Request) -> httpx.Response:
        if richiesta.url.path.endswith("renewals"):
            return httpx.Response(200, json={"data": [], "meta": _meta(0)})
        return httpx.Response(200, json={"data": [
            _riga("valido"),
            _riga("scaduto", ends_at="2020-01-01T00:00:00+00:00"),
            _riga("futuro", starts_at="2099-01-01T00:00:00+00:00",
                  ends_at="2099-06-01T00:00:00+00:00", authorized=False),
        ], "meta": _meta(3)})

    _installa(monkeypatch, gestore)
    scansione = await scansione_completa(_config())
    assert len(scansione.diritti) == 3
    assert [r["id"] for r in scansione.autorizzati_ora] == ["valido"]
