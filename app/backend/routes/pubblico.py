"""
Sito pubblico: richiesta di essere ricontattati da un consulente.

Nessuna registrazione. Si lasciano nome, email e telefono e si accetta l'informativa privacy;
la richiesta parte per email verso gli indirizzi del cliente. **Non si conserva nulla**: ne su
database ne nei log. Se l'invio fallisce l'utente riprova.

Difese contro gli abusi, nell'ordine:
  1. campo trappola nascosto (un bot lo compila, una persona no): si risponde 202 e si scarta;
  2. tempo minimo di compilazione (un bot invia subito): 429, una persona riprova;
  3. limite di richieste per indirizzo IP in un'ora, con memoria nel processo. Su Cloud Run
     ogni istanza ha la sua: e un freno, non una garanzia. Il limite vero lo da il fornitore di posta.
"""
from __future__ import annotations

import logging
import re
import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from typing import Deque, Dict, Optional

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from backend.config.pubblico import ConfigPubblico, get_config_pubblico
from backend.services.invio_email import ErroreInvio, get_invio_email

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/pubblico", tags=["pubblico"])

CHIAVI_CONTESTO = ("s", "o", "r", "c", "da")
_CARATTERI_TELEFONO = re.compile(r"^[0-9+()\-\s.]+$")
_CONTROLLO = re.compile(r"[\x00-\x1f\x7f]")


class RichiestaContatto(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nome: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    telefono: str = Field(..., min_length=6, max_length=25)
    messaggio: str = Field("", max_length=1000)
    consenso: bool
    consenso_versione: str = Field("", max_length=40)
    origine: str = Field("", max_length=200)
    contesto: Dict[str, str] = Field(default_factory=dict)
    # campo trappola: nel modulo e nascosto, una persona non lo compila
    sito_web: str = Field("", max_length=200)
    ms_compilazione: int = Field(0, ge=0, le=86_400_000)

    @field_validator("nome")
    @classmethod
    def _nome(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("nome troppo corto")
        if _CONTROLLO.search(v):
            raise ValueError("nome non valido")
        return v

    @field_validator("telefono")
    @classmethod
    def _telefono(cls, v: str) -> str:
        v = v.strip()
        if not _CARATTERI_TELEFONO.match(v):
            raise ValueError("telefono non valido")
        if not 6 <= sum(c.isdigit() for c in v) <= 15:
            raise ValueError("telefono non valido")
        return v

    @field_validator("messaggio", "origine")
    @classmethod
    def _testo(cls, v: str) -> str:
        # il testo libero puo andare a capo; i caratteri di controllo no
        return re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", v).strip()

    @field_validator("consenso")
    @classmethod
    def _consenso(cls, v: bool) -> bool:
        if v is not True:
            raise ValueError("serve il consenso al trattamento dei dati")
        return v

    @field_validator("contesto")
    @classmethod
    def _contesto(cls, v: Dict[str, str]) -> Dict[str, str]:
        # solo le chiavi note e valori brevi: e un'indicazione per il consulente, non un canale libero
        return {k: _CONTROLLO.sub("", str(val))[:60] for k, val in v.items() if k in CHIAVI_CONTESTO}


class EsitoContatto(BaseModel):
    esito: str


class LimitatoreOrario:
    """Quante richieste per chiave nell'ultima ora. Orologio iniettabile per i test."""

    def __init__(self, orologio=time.monotonic) -> None:
        self._orologio = orologio
        self._richieste: Dict[str, Deque[float]] = defaultdict(deque)

    def consenti(self, chiave: str, massimo: int) -> bool:
        adesso = self._orologio()
        coda = self._richieste[chiave]
        while coda and adesso - coda[0] > 3600:
            coda.popleft()
        if len(coda) >= massimo:
            return False
        coda.append(adesso)
        return True

    def azzera(self) -> None:
        self._richieste.clear()


_limitatore = LimitatoreOrario()


def azzera_limitatore() -> None:
    _limitatore.azzera()


def _indirizzo_client(request: Request) -> str:
    # su Cloud Run il primo elemento di X-Forwarded-For e il client; senza proxy si usa il socket
    inoltrato = request.headers.get("x-forwarded-for", "")
    if inoltrato:
        return inoltrato.split(",")[0].strip() or "sconosciuto"
    return request.client.host if request.client else "sconosciuto"


def componi_corpo(richiesta: RichiestaContatto, config: ConfigPubblico, ricevuta: Optional[datetime] = None) -> str:
    ricevuta = ricevuta or datetime.now(timezone.utc)
    righe = [
        "Nuova richiesta di contatto dal comparatore fondi pensione.",
        "",
        f"Nome: {richiesta.nome}",
        f"Email: {richiesta.email}",
        f"Telefono: {richiesta.telefono}",
    ]
    if richiesta.messaggio:
        righe += ["", "Messaggio:", richiesta.messaggio]
    righe.append("")
    if richiesta.origine:
        righe.append(f"Pagina di provenienza: {richiesta.origine}")
    if richiesta.contesto:
        righe.append("Risposte al percorso: " + ", ".join(f"{k}={v}" for k, v in sorted(richiesta.contesto.items())))
    versione = richiesta.consenso_versione or config.consenso_versione or "non indicata"
    righe += [
        "",
        f"Consenso al trattamento dei dati: dato. Informativa, versione: {versione}.",
        f"Ricevuta il {ricevuta.strftime('%d/%m/%Y alle %H:%M')} UTC.",
        "",
        "Puoi rispondere a questo messaggio: va direttamente alla persona che ha scritto.",
    ]
    return "\n".join(righe)


@router.post(
    "/contatto",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=EsitoContatto,
    summary="Richiesta di essere ricontattati da un consulente",
)
async def contatto(richiesta: RichiestaContatto, request: Request) -> EsitoContatto:
    config = get_config_pubblico()
    if not config.configurato:
        # servizio non attivo: meglio dirlo subito che far credere che la richiesta sia partita
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail={"codice": "non_configurato"})

    if richiesta.sito_web.strip():
        logger.info("richiesta di contatto scartata: campo trappola compilato")
        return EsitoContatto(esito="inviata")  # al bot non si dice che e stato scoperto

    if richiesta.ms_compilazione < config.tempo_minimo_ms:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail={"codice": "troppo_veloce"})

    if not _limitatore.consenti(_indirizzo_client(request), config.richieste_per_ora):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail={"codice": "troppe_richieste"})

    try:
        await get_invio_email(config).invia(
            a=config.destinatari,
            oggetto="Nuova richiesta di contatto dal comparatore fondi pensione",
            corpo=componi_corpo(richiesta, config),
            rispondi_a=str(richiesta.email),
        )
    except ErroreInvio as errore:
        logger.warning("invio della richiesta di contatto fallito: %s", errore)
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail={"codice": "invio_fallito"})

    logger.info("richiesta di contatto inviata")
    return EsitoContatto(esito="inviata")
