"""
Invio di email in uscita.

Un'interfaccia sola (`InvioEmail`) e una implementazione SMTP. Scelta di principio: **nessun
dato personale nei log**. Si registra solo che un invio e riuscito o fallito, mai chi l'ha chiesto
ne il contenuto.
"""
from __future__ import annotations

import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage
from typing import Optional, Protocol, Sequence

from backend.config.pubblico import ConfigPubblico

logger = logging.getLogger(__name__)


class ErroreInvio(Exception):
    """L'invio non e riuscito. Il messaggio non contiene dati dell'utente."""


class InvioEmail(Protocol):
    async def invia(self, *, a: Sequence[str], oggetto: str, corpo: str, rispondi_a: Optional[str] = None) -> None: ...


def _pulito(valore: str, campo: str) -> str:
    """Un'intestazione non puo contenere a capo: sarebbe un modo di aggiungerne altre (header injection)."""
    if "\r" in valore or "\n" in valore:
        raise ErroreInvio(f"valore non valido per {campo}")
    return valore.strip()


def costruisci_messaggio(
    *, mittente: str, a: Sequence[str], oggetto: str, corpo: str, rispondi_a: Optional[str] = None
) -> EmailMessage:
    if not a:
        raise ErroreInvio("nessun destinatario")
    messaggio = EmailMessage()
    messaggio["From"] = _pulito(mittente, "mittente")
    messaggio["To"] = ", ".join(_pulito(x, "destinatario") for x in a)
    messaggio["Subject"] = _pulito(oggetto, "oggetto")
    if rispondi_a:
        messaggio["Reply-To"] = _pulito(rispondi_a, "rispondi_a")
    messaggio.set_content(corpo)
    return messaggio


class InvioSmtp:
    """Invio tramite un server SMTP con STARTTLS (porta 587), bloccante in un thread a parte."""

    def __init__(self, config: ConfigPubblico) -> None:
        self._config = config

    def _invia_sincrono(self, messaggio: EmailMessage) -> None:
        c = self._config
        try:
            with smtplib.SMTP(c.smtp_host, c.smtp_port, timeout=15) as server:
                server.starttls(context=ssl.create_default_context())
                if c.smtp_user:
                    server.login(c.smtp_user, c.smtp_password)
                server.send_message(messaggio)
        except (smtplib.SMTPException, OSError, ssl.SSLError) as errore:
            # solo il tipo dell'errore: il testo puo contenere l'indirizzo del destinatario
            raise ErroreInvio(f"smtp: {type(errore).__name__}") from None

    async def invia(self, *, a: Sequence[str], oggetto: str, corpo: str, rispondi_a: Optional[str] = None) -> None:
        messaggio = costruisci_messaggio(
            mittente=self._config.mittente, a=a, oggetto=oggetto, corpo=corpo, rispondi_a=rispondi_a
        )
        await asyncio.to_thread(self._invia_sincrono, messaggio)


class InvioProva:
    """Non invia nulla: per l'ambiente di prova. Registra solo che una richiesta e arrivata, senza dati."""

    async def invia(self, *, a: Sequence[str], oggetto: str, corpo: str, rispondi_a: Optional[str] = None) -> None:
        logger.info("richiesta di contatto ricevuta in modalita di prova: non inviata a nessuno")


def get_invio_email(config: ConfigPubblico) -> InvioEmail:
    if config.modalita_prova:
        return InvioProva()
    return InvioSmtp(config)
