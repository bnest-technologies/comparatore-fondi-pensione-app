"""
Configurazione del sito pubblico (richiesta di essere ricontattati da un consulente).

Ogni parametro si legge da variabile d'ambiente, cosi lo stesso codice vale per staging e
produzione. La password SMTP e un segreto: va solo in Secret Manager, mai in env_*.json.

Variabili (prefisso APP_PUBBLICO_):
    APP_PUBBLICO_ENABLED             "true" per accettare le richieste
    APP_PUBBLICO_DESTINATARI         indirizzi che ricevono le richieste, separati da virgola
    APP_PUBBLICO_MITTENTE            indirizzo da cui parte il messaggio (deve avere SPF e DKIM)
    APP_PUBBLICO_SMTP_HOST           server di posta in uscita
    APP_PUBBLICO_SMTP_PORT           porta (default 587, con STARTTLS)
    APP_PUBBLICO_SMTP_USER           utente SMTP (facoltativo se il server non lo chiede)
    APP_PUBBLICO_SMTP_PASSWORD       **segreto**: password SMTP
    APP_PUBBLICO_CONSENSO_VERSIONE   versione dell'informativa privacy che l'utente ha accettato
    APP_PUBBLICO_RICHIESTE_PER_ORA   richieste ammesse per indirizzo IP in un'ora (default 5)
    APP_PUBBLICO_TEMPO_MINIMO_MS     tempo minimo di compilazione del modulo (default 2000)
    APP_PUBBLICO_MODALITA_PROVA      "true" solo sull'ambiente di PROVA: la richiesta viene accettata ma NON
                                     inviata a nessuno (non servono destinatari ne posta). Serve a mostrare il
                                     modulo al cliente prima di avere i suoi indirizzi. Mai in produzione.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from typing import Tuple


def _flag(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def _intero(name: str, default: int, minimo: int, massimo: int) -> int:
    raw = os.getenv(name)
    if not raw:
        return default
    try:
        return max(minimo, min(massimo, int(raw)))
    except ValueError:
        return default


def _elenco(name: str) -> Tuple[str, ...]:
    raw = os.getenv(name) or ""
    return tuple(v.strip() for v in raw.split(",") if v.strip())


@dataclass(frozen=True)
class ConfigPubblico:
    enabled: bool = False
    destinatari: Tuple[str, ...] = ()
    mittente: str = ""
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    consenso_versione: str = ""
    richieste_per_ora: int = 5
    tempo_minimo_ms: int = 2000
    modalita_prova: bool = False

    @property
    def configurato(self) -> bool:
        """Pronto: abilitato e, o in modalita di prova, o con destinatari, mittente e server di posta."""
        if not self.enabled:
            return False
        if self.modalita_prova:
            return True
        return bool(self.destinatari and self.mittente and self.smtp_host)


@lru_cache(maxsize=1)
def get_config_pubblico() -> ConfigPubblico:
    return ConfigPubblico(
        enabled=_flag("APP_PUBBLICO_ENABLED"),
        destinatari=_elenco("APP_PUBBLICO_DESTINATARI"),
        mittente=(os.getenv("APP_PUBBLICO_MITTENTE") or "").strip(),
        smtp_host=(os.getenv("APP_PUBBLICO_SMTP_HOST") or "").strip(),
        smtp_port=_intero("APP_PUBBLICO_SMTP_PORT", 587, 1, 65535),
        smtp_user=(os.getenv("APP_PUBBLICO_SMTP_USER") or "").strip(),
        smtp_password=os.getenv("APP_PUBBLICO_SMTP_PASSWORD") or "",
        consenso_versione=(os.getenv("APP_PUBBLICO_CONSENSO_VERSIONE") or "").strip(),
        richieste_per_ora=_intero("APP_PUBBLICO_RICHIESTE_PER_ORA", 5, 1, 1000),
        tempo_minimo_ms=_intero("APP_PUBBLICO_TEMPO_MINIMO_MS", 2000, 0, 60000),
        modalita_prova=_flag("APP_PUBBLICO_MODALITA_PROVA"),
    )


def reset_config_pubblico() -> None:
    get_config_pubblico.cache_clear()
