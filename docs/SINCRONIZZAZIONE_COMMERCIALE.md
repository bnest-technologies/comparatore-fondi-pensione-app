# Sincronizzazione commerciale con PrevidenzaPro

PrevidenzaPro espone due API in sola lettura, server-to-server, che dicono chi ha
diritto al comparatore e con quale storico. Servono a tenere allineato il nostro
elenco di abbonati, **compresi quelli che non hanno mai fatto accesso**, perche i
dati arrivano dal loro sistema commerciale e non dai nostri accessi.

Non sostituiscono il controllo in tempo reale: chi entra nel comparatore viene
autorizzato dal token SSO, come prima. Questo elenco e per la riconciliazione.

## Le due API

```
GET <base>/entitlements   i diritti, adesso
GET <base>/renewals       i periodi acquisiti
```

Autenticazione con l'header `X-Commercial-Api-Key`. Solo HTTPS, solo dal backend:
la chiave non deve mai arrivare al frontend.

Il contratto e a **sostituzione completa** (`full_replace`): a ogni giro si
rilegge tutto e si rimpiazza il dataset locale. Non esiste sincronizzazione
incrementale, e passare `updated_since` fa rispondere 422.

## Come funziona da noi

| Pezzo | File |
| --- | --- |
| Configurazione | `app/backend/config/commerciale.py` |
| Lettura delle API | `app/backend/services/commerciale_service.py` |
| Giro completo | `app/backend/services/sincronizzazione_commerciale.py` |
| Deposito su Firestore | `app/backend/repositories/commerciale_repository.py` |
| Rotte | `app/backend/routes/commerciale.py` |

### Rotte

```
POST /api/commerciale/sincronizza   esegue un giro completo
GET  /api/commerciale/stato         esito dell'ultimo giro (admin)
GET  /api/commerciale/diritti       elenco degli abbonati (admin)
```

`GET /api/commerciale/diritti?solo_validi=true` applica `authorized` e la finestra
`starts_at`/`ends_at` e restituisce solo chi ha diritto in questo istante.

`POST /api/commerciale/sincronizza` si autorizza in due modi: con il segreto
dello scheduler nell'header `X-Sync-Token`, oppure con un token di
amministratore, per lanciarla a mano.

### Le regole che il codice rispetta

Sono quelle del contratto del fornitore, e sono tutte coperte da test:

* i filtri e il `limit` non cambiano dentro una scansione;
* `snapshot_id`, `as_of` e `total` devono restare identici su tutte le pagine: se
  cambiano, la fotografia non e piu la stessa e la scansione si butta;
* si pubblica solo se l'ultima pagina dichiara `complete=true`, `next_cursor` e
  nullo e il numero di id univoci coincide con `total`;
* `complete` descrive la scansione **vista dalla pagina corrente**: sulle pagine
  intermedie e `false` ed e giusto che lo sia. Va letto sull'ultima pagina. (Il
  primo tentativo lo leggeva sulla prima e nessuna scansione paginata passava.)
* un retry puo riconsegnare la stessa pagina: le righe si deduplicano per `id`;
* 401, 403, 422 e 410 non vengono ritentati: insistere non li rende validi;
* **se la lettura non e completa, il dataset locale non viene toccato.** Meglio un
  elenco vecchio di un quarto d'ora che un elenco a cui mancano abbonati veri;
* `ends_at` vale anche se una sincronizzazione fallisce: una riga vecchia con
  `authorized=true` non autorizza oltre la sua scadenza. Per questo il filtro
  guarda sempre la finestra temporale e non si fida dello stato `active`.

I rinnovi vengono letti passando il token `snapshot` del primo dataset, cosi i
due elenchi si riferiscono allo stesso istante.

### Cosa finisce su Firestore

Tre collezioni: `diritti_commerciali`, `rinnovi_commerciali` e
`stato_sincronizzazioni/commerciale`. L'id del documento e l'impronta SHA-256
dell'id del fornitore, che e opaco e puo essere lungo; l'id originale resta nel
documento.

La sostituzione e a batch: prima si scrive quello che c'e, poi si cancella quello
che non c'e piu. Se qualcosa si interrompe a meta, il residuo e una riga vecchia
in piu, non un diritto mancante.

## Configurazione

| Variabile | A cosa serve |
| --- | --- |
| `APP_COMMERCIALE_ENABLED` | `true` per abilitare |
| `APP_COMMERCIALE_BASE_URL` | radice delle due API |
| `APP_COMMERCIALE_API_KEY` | **segreto**, solo da Secret Manager |
| `APP_COMMERCIALE_SOFTWARE_CODE` | vuoto = tutti i codici assegnati a noi (consigliato) |
| `APP_COMMERCIALE_SYNC_TOKEN` | **segreto** che autorizza lo scheduler |
| `APP_COMMERCIALE_LIMIT` | righe per pagina, 1-500 (default 100) |
| `APP_COMMERCIALE_TIMEOUT` | timeout HTTP in secondi (default 30) |
| `APP_COMMERCIALE_MAX_PAGINE` | tetto di sicurezza (default 500) |
| `APP_COMMERCIALE_TENTATIVI` | tentativi per pagina (default 3) |

I due segreti vanno in Secret Manager e mappati in
`infra/deploy/secrets/<env>.secrets`. Mai in `env_*.json`, che e nel repo.

```bash
# la chiave arriva dal fornitore; staging e produzione hanno chiavi diverse
printf '%s' "<chiave>" | gcloud secrets create APP_COMMERCIALE_API_KEY \
  --project accademia-previdenza --data-file=-

# il segreto dello scheduler lo generiamo noi
openssl rand -hex 32 | tr -d '\n' | gcloud secrets create APP_COMMERCIALE_SYNC_TOKEN \
  --project accademia-previdenza --data-file=-
```

Poi in `infra/deploy/secrets/test.secrets`:

```
APP_COMMERCIALE_API_KEY=APP_COMMERCIALE_API_KEY:latest
APP_COMMERCIALE_SYNC_TOKEN=APP_COMMERCIALE_SYNC_TOKEN:latest
```

e `APP_COMMERCIALE_ENABLED` a `"true"` in `env_test.json`.

## La cadenza di 15 minuti

Il backend sta su Cloud Run con istanza minima a zero: **un timer dentro al
processo non girerebbe a container spento**, quindi la cadenza la da un chiamante
esterno.

```bash
gcloud scheduler jobs create http sincronizzazione-commerciale-test \
  --project accademia-previdenza --location europe-west1 \
  --schedule "*/15 * * * *" --time-zone "Europe/Rome" \
  --uri "https://fund-comparison-api-test-570497123995.europe-west1.run.app/api/commerciale/sincronizza" \
  --http-method POST \
  --headers "X-Sync-Token=<segreto>" \
  --attempt-deadline 300s
```

Su `gcloud scheduler jobs create` il parametro e `--headers`; `--update-headers`
esiste solo su `update`. L'API `cloudscheduler.googleapis.com` va abilitata una
volta per progetto.

Il segreto nell'header serve perche il servizio Cloud Run e pubblico
(`allow-unauthenticated`): l'OIDC dello scheduler non verrebbe imposto dalla
piattaforma, quindi il controllo lo fa l'applicazione.

La rotta risponde `503` sugli errori transitori del fornitore, cosi lo scheduler
sa che vale la pena riprovare al giro dopo, e `502` quando il fornitore ci
rifiuta (chiave, scope). In entrambi i casi il dataset resta quello di prima.

## Verifiche fatte

* 33 test automatici su lettura e pubblicazione: paginazione, dedup sui retry,
  fotografia incoerente, totale che non torna, 401/403/410/422/429/500, tetto
  sulle pagine, finestra di validita, e il caso in cui la lettura fallisce e il
  dataset locale non viene toccato.
* Una scansione reale contro lo staging del fornitore con `limit=1`, per forzare
  la paginazione: 4 pagine, 2 diritti (entrambi validi), 2 rinnovi, una sola
  fotografia. E questa prova ad aver fatto emergere il difetto su `complete`.
* Il 12/11/2026 il fornitore ha emesso un ordine di prova (abbonamento mensile
  al singolo software, 9,99 EUR): arrivato correttamente alla scansione dopo
  pochi minuti, come diritto `standalone` valido dal 12/11 al 12/12 e come
  rinnovo `purchase` con `payment_status: succeeded`, `order_id` e `amount`.

## Stato attuale (16/11/2026)

Attiva sull'ambiente di **test**, contro lo **staging** del fornitore:

* segreti `APP_COMMERCIALE_API_KEY` e `APP_COMMERCIALE_SYNC_TOKEN` su Secret
  Manager, montati per riferimento sulla revisione di Cloud Run;
* `APP_COMMERCIALE_ENABLED=true` in `env_test.json`;
* job `sincronizzazione-commerciale-test` ogni 15 minuti (fuso Europe/Rome);
* primo giro riuscito: 2 pagine, 3 diritti (3 validi), 3 rinnovi, nessuna
  rimozione. La rotta risponde 401 senza segreto e con segreto errato.

## Cose ancora aperte

* Fino a gennaio 2027 si resta su staging: il fornitore fa un mese di beta con
  consulenti selezionati. La chiave di produzione non e ancora stata generata e
  sara diversa da quella di staging, come prevede il contratto.
* `amount` arriva in **centesimi**: `999` per un abbonamento da 9,99 EUR. E un
  dato osservato su un ordine vero, non scritto nel contratto. Da farsi
  confermare prima di mostrare un importo da qualunque parte.
* I tre istanti dello stesso ordine non stanno sullo stesso fuso: `confirmed_at`
  `08:19:00Z`, `starts_at` `09:20:07Z`, `created_at` `10:20:07Z`. Gli ultimi due
  hanno gli stessi secondi, quindi sono lo stesso istante scritto in due fusi.
  Finche non e chiarito, un abbonato appena iscritto puo risultare "non ancora
  valido" per un'ora nella nostra riconciliazione, e scadere un'ora dopo.
* L'`id` del rinnovo coincide con l'`id` del diritto dello stesso periodo. Se un
  periodo generasse piu operazioni (rimborso, cambio piano) due righe avrebbero
  lo stesso id e la deduplica per id ne perderebbe una.
* Nessuna prova con piu di una pagina per dataset su dati veri di produzione.
