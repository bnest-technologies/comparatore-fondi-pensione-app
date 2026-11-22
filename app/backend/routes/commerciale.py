"""
Rotte della sincronizzazione commerciale con PrevidenzaPro.

    POST /api/commerciale/sincronizza   esegue un giro completo
    GET  /api/commerciale/stato         esito dell'ultimo giro
    GET  /api/commerciale/diritti       elenco degli abbonati come lo vediamo noi

La sincronizzazione va fatta ogni quarto d'ora. Il nostro backend sta su Cloud
Run con istanza minima a zero: un timer interno al processo non girerebbe quando
il container e spento, quindi la cadenza la da un chiamante esterno (Cloud
Scheduler) che bussa su questa rotta. Per questo la rotta accetta due modi di
autorizzarsi: il segreto dello scheduler nell'header, oppure un amministratore
autenticato che la lancia a mano.
"""
from __future__ import annotations

import hmac
import logging
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status

from backend.auth import require_roles
from backend.auth.models import AuthClaims
from backend.config.commerciale import get_config_commerciale
from backend.repositories.commerciale_repository import DepositoCommerciale
from backend.services.commerciale_service import ErroreCommerciale, diritto_valido
from backend.services.sincronizzazione_commerciale import sincronizza

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/commerciale", tags=["commerciale"])

# Errori del fornitore che non dipendono da noi: si risponde 503, cosi lo
# scheduler sa che vale la pena riprovare al giro dopo.
CODICI_TRANSITORI = {
    "servizio_non_disponibile",
    "limite_richieste",
    "fotografia_scaduta",
    "fotografia_incoerente",
    "scansione_incompleta",
    "risposta_non_valida",
    "troppe_pagine",
}


def _segreto_valido(fornito: Optional[str], atteso: str) -> bool:
    if not atteso or not fornito:
        return False
    return hmac.compare_digest(fornito.strip(), atteso)


@router.post("/sincronizza")
async def esegui_sincronizzazione(
    x_sync_token: Optional[str] = Header(default=None, alias="X-Sync-Token"),
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    """
    Rilegge tutto da PrevidenzaPro e sostituisce il nostro elenco.

    Autorizzata dal segreto dello scheduler oppure da un token di amministratore.
    Il segreto non viene mai scritto nei log.
    """
    config = get_config_commerciale()

    autorizzato = _segreto_valido(x_sync_token, config.sync_token)
    if not autorizzato:
        # Senza il segreto resta la via manuale: un admin autenticato.
        try:
            await require_roles("admin")(authorization or "")
            autorizzato = True
        except HTTPException:
            autorizzato = False
        except Exception:  # noqa: BLE001 - header assente o malformato
            autorizzato = False

    if not autorizzato:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sincronizzazione non autorizzata",
        )

    if not config.configurato:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Sincronizzazione commerciale non configurata su questo ambiente",
        )

    try:
        return await sincronizza(config)
    except ErroreCommerciale as exc:
        if exc.codice in CODICI_TRANSITORI:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Sincronizzazione non riuscita: {exc.motivo}",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Sincronizzazione rifiutata dal fornitore: {exc.motivo}",
        ) from exc


@router.get("/stato")
async def stato_sincronizzazione(
    claims: AuthClaims = Depends(require_roles("admin")),
) -> Dict[str, Any]:
    """Com'e andato l'ultimo giro e a quando risale il dataset pubblicato."""
    deposito = DepositoCommerciale()
    stato = await deposito.leggi_stato()
    if not stato:
        return {"esito": "mai_eseguito", "errore": None}
    return stato


@router.get("/diritti")
async def elenco_diritti(
    solo_validi: bool = Query(
        default=False,
        description="Solo le righe che autorizzano l'accesso in questo istante",
    ),
    limite: int = Query(default=500, ge=1, le=5000),
    claims: AuthClaims = Depends(require_roles("admin")),
) -> Dict[str, Any]:
    """
    L'elenco degli abbonati come risulta dall'ultima sincronizzazione.

    Comprende anche chi non ha mai fatto accesso al comparatore: i dati arrivano
    dal sistema commerciale, non dai nostri accessi. Le righe non autorizzate
    restano nell'elenco perche servono alla riconciliazione; `solo_validi` le
    esclude applicando `authorized` e la finestra `starts_at`/`ends_at`.
    """
    deposito = DepositoCommerciale()
    righe: List[Dict[str, Any]] = await deposito.elenco_diritti(limite)
    if solo_validi:
        righe = [r for r in righe if diritto_valido(r)]
    return {"totale": len(righe), "diritti": righe}
