"""
Configurazione della sincronizzazione commerciale con PrevidenzaPro.

PrevidenzaPro espone due API in sola lettura, server-to-server, che dicono chi
ha diritto al comparatore e con quale storico di rinnovi. Non sostituiscono il
controllo SSO in tempo reale: servono a tenere allineato il nostro elenco di
abbonati, compresi quelli che non hanno ancora fatto il primo accesso.

Il contratto e a sostituzione completa (`full_replace`): a ogni giro si rilegge
tutto e si rimpiazza il dataset locale. Non esiste sincronizzazione incrementale
e il parametro `updated_since` viene rifiutato con 422 dal fornitore.

Variabili (prefisso APP_COMMERCIALE_):
    APP_COMMERCIALE_ENABLED        "true" per abilitare la sincronizzazione
    APP_COMMERCIALE_BASE_URL       radice delle due API, senza slash finale
    APP_COMMERCIALE_API_KEY        segreto per l'header X-Commercial-Api-Key.
                                   Va solo in Secret Manager: mai nel repo,
                                   mai nei log, mai nel frontend.
    APP_COMMERCIALE_SOFTWARE_CODE  codice da filtrare. Vuoto (consigliato) =
                                   tutti e soli i codici assegnati a noi.
    APP_COMMERCIALE_SYNC_TOKEN     segreto che autorizza la chiamata a
                                   /api/commerciale/sincronizza, usato dallo
                                   scheduler. Senza di esso resta possibile
                                   solo la chiamata manuale di un admin.
    APP_COMMERCIALE_LIMIT          righe per pagina, 1-500 (default 100)
    APP_COMMERCIALE_TIMEOUT        timeout HTTP in secondi (default 30)
    APP_COMMERCIALE_MAX_PAGINE     tetto di sicurezza sulle pagine di una
                                   scansione (default 500)
    APP_COMMERCIALE_TENTATIVI      tentativi per singola pagina (default 3)
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache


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
        valore = int(raw)
    except ValueError:
        return default
    return max(minimo, min(massimo, valore))


@dataclass(frozen=True)
class ConfigCommerciale:
    enabled: bool = False
    base_url: str = ""
    api_key: str = ""
    software_code: str = ""
    sync_token: str = ""
    limit: int = 100
    timeout_seconds: int = 30
    max_pagine: int = 500
    tentativi: int = 3

    @property
    def configurato(self) -> bool:
        """True quando c'e tutto il necessario per interrogare il fornitore."""
        return bool(self.enabled and self.base_url and self.api_key)

    def url(self, dataset: str) -> str:
        return f"{self.base_url}/{dataset}"


@lru_cache(maxsize=1)
def get_config_commerciale() -> ConfigCommerciale:
    return ConfigCommerciale(
        enabled=_flag("APP_COMMERCIALE_ENABLED", False),
        base_url=(os.getenv("APP_COMMERCIALE_BASE_URL") or "").strip().rstrip("/"),
        api_key=(os.getenv("APP_COMMERCIALE_API_KEY") or "").strip(),
        software_code=(os.getenv("APP_COMMERCIALE_SOFTWARE_CODE") or "").strip(),
        sync_token=(os.getenv("APP_COMMERCIALE_SYNC_TOKEN") or "").strip(),
        limit=_intero("APP_COMMERCIALE_LIMIT", 100, 1, 500),
        timeout_seconds=_intero("APP_COMMERCIALE_TIMEOUT", 30, 5, 300),
        max_pagine=_intero("APP_COMMERCIALE_MAX_PAGINE", 500, 1, 10000),
        tentativi=_intero("APP_COMMERCIALE_TENTATIVI", 3, 1, 10),
    )


def reset_config_commerciale() -> None:
    """Svuota la cache: serve ai test che cambiano le variabili d'ambiente."""
    get_config_commerciale.cache_clear()
