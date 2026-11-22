"""Sito pubblico: richiesta di ricontatto. Validazione, difese contro gli abusi e riservatezza."""
from __future__ import annotations

import logging

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.config.pubblico import reset_config_pubblico
from backend.routes import pubblico
from backend.services.invio_email import ErroreInvio


class InvioFinto:
    def __init__(self, errore: Exception | None = None):
        self.inviati: list[dict] = []
        self.errore = errore

    async def invia(self, *, a, oggetto, corpo, rispondi_a=None):
        if self.errore:
            raise self.errore
        self.inviati.append(dict(a=list(a), oggetto=oggetto, corpo=corpo, rispondi_a=rispondi_a))


VALIDA = dict(
    nome="Mario Rossi", email="mario.rossi@example.com", telefono="+39 333 1234567",
    messaggio="Vorrei capire se conviene.", consenso=True, consenso_versione="2026-11",
    origine="/risultati", contesto={"s": "autonomo", "o": "lungo", "r": "alto"},
    sito_web="", ms_compilazione=15000,
)


@pytest.fixture
def ambiente(monkeypatch):
    for k, v in {
        "APP_PUBBLICO_ENABLED": "true", "APP_PUBBLICO_DESTINATARI": "contatti@cliente.it, altro@cliente.it",
        "APP_PUBBLICO_MITTENTE": "noreply@bnest.it", "APP_PUBBLICO_SMTP_HOST": "smtp.finto.it",
        "APP_PUBBLICO_CONSENSO_VERSIONE": "2026-11-config",
    }.items():
        monkeypatch.setenv(k, v)
    reset_config_pubblico()
    pubblico.azzera_limitatore()
    yield
    reset_config_pubblico()
    pubblico.azzera_limitatore()


@pytest.fixture
def invio(monkeypatch, ambiente):
    finto = InvioFinto()
    monkeypatch.setattr(pubblico, "get_invio_email", lambda config: finto)
    return finto


@pytest.fixture
def client(ambiente):
    app = FastAPI()
    app.include_router(pubblico.router, prefix="/api")
    return TestClient(app)


def _post(client, **modifiche):
    corpo = {**VALIDA, **modifiche}
    return client.post("/api/pubblico/contatto", json=corpo)


class TestConfigurazione:
    def test_non_configurato_risponde_503_e_non_invia(self, monkeypatch, client):
        monkeypatch.setenv("APP_PUBBLICO_ENABLED", "false")
        reset_config_pubblico()
        finto = InvioFinto()
        monkeypatch.setattr(pubblico, "get_invio_email", lambda c: finto)
        r = _post(client)
        assert r.status_code == 503 and r.json()["detail"]["codice"] == "non_configurato"
        assert finto.inviati == []

    @pytest.mark.parametrize("variabile", ["APP_PUBBLICO_DESTINATARI", "APP_PUBBLICO_MITTENTE", "APP_PUBBLICO_SMTP_HOST"])
    def test_manca_un_pezzo_non_e_configurato(self, monkeypatch, client, variabile):
        monkeypatch.delenv(variabile)
        reset_config_pubblico()
        assert _post(client).status_code == 503

    def test_nessun_segreto_nel_repo(self):
        import pathlib
        radice = pathlib.Path(__file__).resolve().parents[2]
        for env in radice.glob("env_*.json"):
            assert "SMTP_PASSWORD" not in env.read_text(encoding="utf-8"), env.name


class TestModalitaProva:
    """Sull'ambiente di prova il modulo funziona ma non spedisce nulla: il cliente lo prova prima di darci gli indirizzi."""

    @pytest.fixture
    def prova(self, monkeypatch, ambiente):
        for v in ("APP_PUBBLICO_DESTINATARI", "APP_PUBBLICO_MITTENTE", "APP_PUBBLICO_SMTP_HOST"):
            monkeypatch.delenv(v)
        monkeypatch.setenv("APP_PUBBLICO_MODALITA_PROVA", "true")
        reset_config_pubblico()

    def test_e_spenta_di_default(self, ambiente):
        from backend.config.pubblico import get_config_pubblico
        assert get_config_pubblico().modalita_prova is False

    def test_senza_destinatari_ne_posta_accetta_la_richiesta(self, client, prova):
        r = _post(client)
        assert r.status_code == 202 and r.json() == {"esito": "inviata"}

    def test_non_usa_la_posta(self, client, prova, monkeypatch):
        from backend.services import invio_email
        def vietato(*a, **k): raise AssertionError("in modalita di prova non si apre nessuna connessione SMTP")
        monkeypatch.setattr(invio_email.smtplib, "SMTP", vietato)
        assert _post(client).status_code == 202

    def test_il_sender_e_quello_di_prova(self, prova):
        from backend.config.pubblico import get_config_pubblico
        from backend.services.invio_email import InvioProva, get_invio_email
        assert isinstance(get_invio_email(get_config_pubblico()), InvioProva)

    def test_se_il_servizio_e_spento_resta_spento_anche_in_prova(self, client, prova, monkeypatch):
        monkeypatch.setenv("APP_PUBBLICO_ENABLED", "false")
        reset_config_pubblico()
        assert _post(client).status_code == 503

    def test_le_difese_valgono_anche_in_prova(self, client, prova):
        assert _post(client, ms_compilazione=100).status_code == 429
        assert _post(client, consenso=False).status_code == 422

    def test_niente_dati_nei_log_neanche_in_prova(self, client, prova, caplog):
        with caplog.at_level(logging.DEBUG):
            _post(client)
        assert "mario" not in caplog.text.lower() and "example.com" not in caplog.text.lower()
        assert "non inviata" in caplog.text

    def test_nessun_env_di_produzione_la_attiva(self):
        import pathlib
        radice = pathlib.Path(__file__).resolve().parents[2]
        assert "MODALITA_PROVA" not in (radice / "env_prod.json").read_text(encoding="utf-8")


class TestInvio:
    def test_richiesta_valida_parte_verso_i_destinatari_del_cliente(self, client, invio):
        r = _post(client)
        assert r.status_code == 202 and r.json() == {"esito": "inviata"}
        assert len(invio.inviati) == 1
        m = invio.inviati[0]
        assert m["a"] == ["contatti@cliente.it", "altro@cliente.it"]
        assert m["rispondi_a"] == "mario.rossi@example.com"  # il consulente risponde a chi ha scritto
        assert "richiesta di contatto" in m["oggetto"].lower()

    def test_il_corpo_ha_tutto_cio_che_serve_al_consulente(self, client, invio):
        _post(client)
        corpo = invio.inviati[0]["corpo"]
        for atteso in ("Mario Rossi", "mario.rossi@example.com", "+39 333 1234567", "Vorrei capire se conviene.",
                       "/risultati", "o=lungo", "r=alto", "s=autonomo", "versione: 2026-11", "Consenso"):
            assert atteso in corpo, atteso

    def test_senza_messaggio_il_corpo_non_ha_la_sezione(self, client, invio):
        _post(client, messaggio="")
        assert "Messaggio:" not in invio.inviati[0]["corpo"]

    def test_versione_dell_informativa_di_riserva_dalla_configurazione(self, client, invio):
        _post(client, consenso_versione="")
        assert "versione: 2026-11-config" in invio.inviati[0]["corpo"]

    def test_invio_fallito_risponde_503_senza_dati_dell_utente(self, monkeypatch, client, ambiente):
        monkeypatch.setattr(pubblico, "get_invio_email", lambda c: InvioFinto(ErroreInvio("smtp: TimeoutError")))
        r = _post(client)
        assert r.status_code == 503 and r.json()["detail"]["codice"] == "invio_fallito"
        assert "mario" not in r.text.lower()


class TestValidazione:
    @pytest.mark.parametrize("modifica", [
        dict(consenso=False),
        dict(email="non-una-email"), dict(email="a@b"), dict(email="mario\r\nBcc: spia@evil.it"),
        dict(telefono="abcdefgh"), dict(telefono="123"), dict(telefono="1" * 20), dict(telefono="333 <script>"),
        dict(nome="M"), dict(nome=""), dict(nome="x" * 101),
        dict(messaggio="x" * 1001),
        dict(ms_compilazione=-1),
        dict(non_previsto="x"),
    ])
    def test_richieste_non_valide_rifiutate(self, client, invio, modifica):
        assert _post(client, **modifica).status_code == 422
        assert invio.inviati == []

    def test_consenso_mancante_rifiutato(self, client, invio):
        corpo = {k: v for k, v in VALIDA.items() if k != "consenso"}
        assert client.post("/api/pubblico/contatto", json=corpo).status_code == 422
        assert invio.inviati == []

    @pytest.mark.parametrize("telefono", ["333 1234567", "+39 333 1234567", "(02) 1234-5678", "0039.333.1234567"])
    def test_formati_di_telefono_comuni_accettati(self, client, invio, telefono):
        assert _post(client, telefono=telefono).status_code == 202

    def test_contesto_solo_chiavi_note_e_valori_brevi(self, client, invio):
        _post(client, contesto={"s": "autonomo", "hack": "x", "c": "y" * 200})
        corpo = invio.inviati[0]["corpo"]
        assert "hack" not in corpo and "s=autonomo" in corpo
        assert "y" * 61 not in corpo

    def test_i_caratteri_di_controllo_nel_messaggio_vengono_tolti(self, client, invio):
        _post(client, messaggio="ciao\x00\x07 come stai\nsecondo rigo")
        corpo = invio.inviati[0]["corpo"]
        assert "\x00" not in corpo and "\x07" not in corpo and "secondo rigo" in corpo

    def test_il_nome_non_puo_diventare_intestazione(self, client, invio):
        _post(client, nome="Mario\r\nBcc: spia@evil.it")
        m = invio.inviati[0]
        assert m["rispondi_a"] == "mario.rossi@example.com"
        assert "\r" not in m["oggetto"] and "\n" not in m["oggetto"]


class TestAbusi:
    def test_campo_trappola_compilato_si_scarta_senza_dirlo(self, client, invio):
        r = _post(client, sito_web="http://spam.example")
        assert r.status_code == 202 and r.json() == {"esito": "inviata"}
        assert invio.inviati == []

    def test_compilazione_troppo_veloce(self, client, invio):
        r = _post(client, ms_compilazione=300)
        assert r.status_code == 429 and r.json()["detail"]["codice"] == "troppo_veloce"
        assert invio.inviati == []

    def test_chi_riprova_dopo_un_invio_troppo_veloce_passa(self, client, invio):
        assert _post(client, ms_compilazione=300).status_code == 429
        assert _post(client, ms_compilazione=9000).status_code == 202

    def test_limite_per_indirizzo_ip(self, client, invio):
        for _ in range(5):
            assert _post(client).status_code == 202
        r = _post(client)
        assert r.status_code == 429 and r.json()["detail"]["codice"] == "troppe_richieste"
        assert len(invio.inviati) == 5

    def test_indirizzi_diversi_non_si_influenzano(self, client, invio):
        for _ in range(5):
            assert client.post("/api/pubblico/contatto", json=VALIDA, headers={"x-forwarded-for": "10.0.0.1"}).status_code == 202
        assert client.post("/api/pubblico/contatto", json=VALIDA, headers={"x-forwarded-for": "10.0.0.1"}).status_code == 429
        assert client.post("/api/pubblico/contatto", json=VALIDA, headers={"x-forwarded-for": "10.0.0.2"}).status_code == 202

    def test_si_usa_il_primo_indirizzo_di_x_forwarded_for(self, client, invio):
        h = {"x-forwarded-for": "10.0.0.9, 35.1.1.1"}
        for _ in range(5):
            assert client.post("/api/pubblico/contatto", json=VALIDA, headers=h).status_code == 202
        assert client.post("/api/pubblico/contatto", json=VALIDA, headers={"x-forwarded-for": "10.0.0.9, 99.9.9.9"}).status_code == 429

    def test_il_limite_si_libera_dopo_un_ora(self):
        ora = [0.0]
        lim = pubblico.LimitatoreOrario(orologio=lambda: ora[0])
        assert all(lim.consenti("ip", 3) for _ in range(3))
        assert not lim.consenti("ip", 3)
        ora[0] = 3601
        assert lim.consenti("ip", 3)

    def test_il_limite_e_configurabile(self, monkeypatch, client, invio):
        monkeypatch.setenv("APP_PUBBLICO_RICHIESTE_PER_ORA", "2")
        reset_config_pubblico()
        assert _post(client).status_code == 202 and _post(client).status_code == 202
        assert _post(client).status_code == 429


class TestRiservatezza:
    def test_niente_dati_personali_nei_log(self, client, invio, caplog):
        with caplog.at_level(logging.DEBUG):
            _post(client)
            _post(client, sito_web="spam")
            _post(client, ms_compilazione=10)
        testo = caplog.text.lower()
        for dato in ("mario", "rossi", "example.com", "1234567", "vorrei capire"):
            assert dato not in testo, dato

    def test_niente_dati_personali_nei_log_se_l_invio_fallisce(self, monkeypatch, client, ambiente, caplog):
        monkeypatch.setattr(pubblico, "get_invio_email", lambda c: InvioFinto(ErroreInvio("smtp: SMTPRecipientsRefused")))
        with caplog.at_level(logging.DEBUG):
            _post(client)
        assert "mario" not in caplog.text.lower() and "example.com" not in caplog.text.lower()

    def test_la_risposta_non_ripete_i_dati_inviati(self, client, invio):
        r = _post(client)
        assert "mario" not in r.text.lower() and "1234567" not in r.text
