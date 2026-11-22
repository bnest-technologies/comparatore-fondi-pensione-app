"""Invio email: costruzione del messaggio e invio SMTP (senza rete: il server e finto)."""
from __future__ import annotations

import smtplib

import pytest

from backend.config.pubblico import ConfigPubblico
from backend.services import invio_email
from backend.services.invio_email import ErroreInvio, InvioSmtp, costruisci_messaggio


def _config(**extra) -> ConfigPubblico:
    base = dict(enabled=True, destinatari=("a@cliente.it",), mittente="noreply@bnest.it",
                smtp_host="smtp.finto.it", smtp_port=587, smtp_user="utente", smtp_password="segreto")
    base.update(extra)
    return ConfigPubblico(**base)


class TestCostruisciMessaggio:
    def test_intestazioni_e_corpo(self):
        m = costruisci_messaggio(mittente="noreply@bnest.it", a=["a@x.it", "b@x.it"], oggetto="Ciao", corpo="Testo", rispondi_a="u@y.it")
        assert m["From"] == "noreply@bnest.it"
        assert m["To"] == "a@x.it, b@x.it"
        assert m["Subject"] == "Ciao"
        assert m["Reply-To"] == "u@y.it"
        assert m.get_content().strip() == "Testo"

    def test_senza_rispondi_a_niente_intestazione(self):
        m = costruisci_messaggio(mittente="n@b.it", a=["a@x.it"], oggetto="O", corpo="C")
        assert m["Reply-To"] is None

    @pytest.mark.parametrize("campo", ["oggetto", "rispondi_a", "mittente"])
    def test_a_capo_nelle_intestazioni_rifiutato(self, campo):
        args = dict(mittente="n@b.it", a=["a@x.it"], oggetto="O", corpo="C", rispondi_a="u@y.it")
        args[campo] = "valore\r\nBcc: spia@evil.it"
        with pytest.raises(ErroreInvio):
            costruisci_messaggio(**args)

    def test_a_capo_in_un_destinatario_rifiutato(self):
        with pytest.raises(ErroreInvio):
            costruisci_messaggio(mittente="n@b.it", a=["a@x.it\nBcc: spia@evil.it"], oggetto="O", corpo="C")

    def test_senza_destinatari_errore(self):
        with pytest.raises(ErroreInvio):
            costruisci_messaggio(mittente="n@b.it", a=[], oggetto="O", corpo="C")

    def test_il_corpo_puo_avere_a_capo(self):
        m = costruisci_messaggio(mittente="n@b.it", a=["a@x.it"], oggetto="O", corpo="riga1\nriga2\nBcc: non-e-una-intestazione")
        assert m["Bcc"] is None
        assert "riga2" in m.get_content()


class _ServerFinto:
    chiamate: list = []
    errore: Exception | None = None

    def __init__(self, host, port, timeout=None):
        type(self).chiamate = [("connect", host, port, timeout)]
        if type(self).errore:
            raise type(self).errore

    def __enter__(self): return self
    def __exit__(self, *a): return False
    def starttls(self, context=None): type(self).chiamate.append(("starttls", context is not None))
    def login(self, u, p): type(self).chiamate.append(("login", u, p))
    def send_message(self, m): type(self).chiamate.append(("send", m["To"]))


@pytest.fixture
def smtp_finto(monkeypatch):
    _ServerFinto.chiamate = []
    _ServerFinto.errore = None
    monkeypatch.setattr(invio_email.smtplib, "SMTP", _ServerFinto)
    return _ServerFinto


@pytest.mark.asyncio
class TestInvioSmtp:
    async def test_sequenza_connessione_tls_accesso_invio(self, smtp_finto):
        await InvioSmtp(_config()).invia(a=["a@cliente.it"], oggetto="O", corpo="C", rispondi_a="u@y.it")
        passi = [c[0] for c in smtp_finto.chiamate]
        assert passi == ["connect", "starttls", "login", "send"]
        assert smtp_finto.chiamate[0][1:3] == ("smtp.finto.it", 587)
        assert smtp_finto.chiamate[1] == ("starttls", True)  # con un contesto TLS vero

    async def test_senza_utente_non_fa_login(self, smtp_finto):
        await InvioSmtp(_config(smtp_user="")).invia(a=["a@cliente.it"], oggetto="O", corpo="C")
        assert "login" not in [c[0] for c in smtp_finto.chiamate]

    async def test_timeout_impostato(self, smtp_finto):
        await InvioSmtp(_config()).invia(a=["a@cliente.it"], oggetto="O", corpo="C")
        assert smtp_finto.chiamate[0][3] == 15

    @pytest.mark.parametrize("errore", [smtplib.SMTPAuthenticationError(535, b"no"), smtplib.SMTPRecipientsRefused({}), ConnectionRefusedError("x"), TimeoutError()])
    async def test_errori_di_rete_e_di_server_diventano_errore_invio(self, smtp_finto, errore):
        smtp_finto.errore = errore
        with pytest.raises(ErroreInvio):
            await InvioSmtp(_config()).invia(a=["a@cliente.it"], oggetto="O", corpo="C")

    async def test_il_messaggio_di_errore_non_contiene_dati_dell_utente(self, smtp_finto):
        smtp_finto.errore = smtplib.SMTPRecipientsRefused({"mario.rossi@privato.it": (550, b"rifiutato")})
        with pytest.raises(ErroreInvio) as e:
            await InvioSmtp(_config()).invia(a=["mario.rossi@privato.it"], oggetto="O", corpo="C", rispondi_a="mario.rossi@privato.it")
        assert "mario" not in str(e.value).lower() and "privato" not in str(e.value).lower()
        assert e.value.__cause__ is None  # nemmeno nella catena delle eccezioni
