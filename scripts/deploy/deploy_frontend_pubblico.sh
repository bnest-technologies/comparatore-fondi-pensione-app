#!/usr/bin/env bash
# Rilascio del sito pubblico (app/frontend/pubblico) su Firebase Hosting.
#
#   scripts/deploy/deploy_frontend_pubblico.sh --env pubblico-test
#
# Legge infra/deploy/environments/<env>.env. Costruisce con `build:pubblico`, controlla che l'indirizzo
# del backend sia dentro il pacchetto e pubblica sul target indicato.
set -euo pipefail

TARGET_ENV=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --env) TARGET_ENV="${2:-}"; shift 2 ;;
    -h|--help) sed -n '2,8p' "$0"; exit 0 ;;
    *) echo "Argomento sconosciuto: $1" >&2; exit 1 ;;
  esac
done

if [[ -z "$TARGET_ENV" || ! "$TARGET_ENV" =~ ^[A-Za-z0-9._-]+$ ]]; then
  echo "--env e obbligatorio (solo lettere, numeri, punto, trattino)" >&2; exit 1
fi
CONFIG_FILE="infra/deploy/environments/${TARGET_ENV}.env"
[[ -f "$CONFIG_FILE" ]] || { echo "Configurazione non trovata: $CONFIG_FILE (parti da ${CONFIG_FILE}.example)" >&2; exit 1; }
# shellcheck disable=SC1090
source "$CONFIG_FILE"

for v in FIREBASE_PROJECT_ID FIREBASE_HOSTING_TARGET FRONTEND_VITE_API_BASE; do
  [[ -n "${!v:-}" ]] || { echo "Manca $v in $CONFIG_FILE" >&2; exit 1; }
done

echo "Costruzione del sito pubblico per ${TARGET_ENV}"
echo "Backend: ${FRONTEND_VITE_API_BASE}"
frontend_env=()
while IFS= read -r nome; do frontend_env+=("${nome#FRONTEND_}=${!nome}"); done < <(compgen -A variable FRONTEND_VITE_ | sort)

( cd app/frontend && env "${frontend_env[@]}" pnpm build:pubblico )

grep -R -q -F "${FRONTEND_VITE_API_BASE}" app/frontend/dist-pubblico || {
  echo "Verifica fallita: l'indirizzo del backend non e nel pacchetto" >&2; exit 1; }
echo "Verifica del pacchetto superata"

echo "Pubblicazione su ${FIREBASE_PROJECT_ID}, target ${FIREBASE_HOSTING_TARGET}"
firebase deploy --only "hosting:${FIREBASE_HOSTING_TARGET}" --project "$FIREBASE_PROJECT_ID"
