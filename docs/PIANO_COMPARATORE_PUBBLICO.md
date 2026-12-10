# Piano di sviluppo: comparatore fondi pensione per il pubblico

Contratto firmato da Accademia Previdenza (Patrimoney S.r.l.). Questo documento è il
piano di lavoro: cosa si costruisce, in che ordine, quando una fase è finita e cosa
manca da parte del cliente. Si aggiorna a ogni fase chiusa (vedi "Avanzamento").

## 1. Cosa abbiamo firmato

Un sito web di confronto dei fondi pensione rivolto al **pubblico non esperto**,
distinto dal comparatore per i consulenti e con la stessa base dati.

**Incluso (art. 2)**

* percorso guidato di tre domande che porta l'utente ai fondi più adatti;
* avviso sul fondo di categoria collegato al contratto di lavoro;
* risultati con costi e stima della pensione;
* schede pubbliche dei 489 comparti;
* richiesta di essere ricontattati da un consulente, inviata a un indirizzo email del cliente;
* grafica coerente con l'identità di Accademia Previdenza, da computer e da smartphone;
* versione di prova, un giro di correzioni, messa online sul dominio indicato.

**Escluso, salvo preventivo (art. 3)**

aree riservate, registrazione e pagamenti; integrazioni con CRM o software di terzi;
profilo del comparto e dati dalle note informative; marchio o logo nuovo; testi legali,
privacy, cookie e parere sul confine tra informazione e consulenza; promozione e SEO;
supporto diretto agli utenti finali.

**Tempi (art. 4 e 5)**

* versione di prova entro **2 settimane dal ricevimento di tutto il materiale**;
* rilascio entro il **15 gennaio 2027**;
* i termini slittano di pari durata se il cliente ritarda materiale o risposte;
* il cliente ha **10 giorni lavorativi** per segnalare difformità, poi **un solo giro**
  di correzioni; senza segnalazioni la versione si intende accettata;
* 60 giorni di correzioni gratuite dal rilascio, poi canone di 50 € al mese.

## 2. Input del cliente

Fonte: trascrizione del meeting del **2 novembre 2026** (Paolo, Alvise Gini, Andrea, Eugenio, Giovanni),
`Meeting/20261102_Ripresa progetti simulatore previdenziale e comparatore fondi per retail.docx`.

| Tema | Deciso nel meeting | Come è recepito |
| --- | --- | --- |
| Scopo | portare contatti ai consulenti (anche di Paolo e Andrea), dare visibilità alle SGR, educazione previdenziale | modulo di contatto e classifica |
| Accesso | aperto e gratuito, **senza registrazione**; per la consulenza si lascia nome, email e telefono | F5 senza account |
| Destinatari, in ordine | **1. autonomi** (anche forfettari), **2. giovani al primo impiego**, **3. dipendenti con fondo di categoria**; percorso e testi cambiano per gruppo | `TESTI_GRUPPO` e domande per gruppo |
| Fondi mostrati | **tutti i 489** all'inizio; selezione solo quando arriveranno le SGR | nessuna selezione |
| Classifica | sì: posizioni 1°, 2°, 3° e una sezione dei migliori degli ultimi tempi | pagina Classifica, numerazione nei risultati |
| Voto | **voto a stelline** (score 0-10), lo stesso del comparatore dei consulenti, con avviso che non è un consiglio di acquisto; **non** la classe A-E | componente Voto |
| TFR e datore | previsti nella stima | stima con TFR e contributo datore |
| Grafica | mobile first, più chiara del moodboard | tema chiaro, mobile first |
| Parere legale informazione/consulenza | lo fornisce il cliente | avvisi provvisori da validare |
| Testi, articoli, newsletter | a carico del cliente (piano editoriale di sei mesi) | fuori dal contratto |
| Marchio | **resta Accademia Previdenza**: è la decisione più recente, confermata il 22/11/2026 (nel meeting si era parlato di un marchio nuovo per il retail, ipotesi "punto pensione") | nome e logo di Accademia, un marchio nuovo resta escluso dal contratto |

Ancora non ricevuti: vedi "Cosa serve dal cliente, in concreto" qui sotto.
Nessuno blocca la costruzione; bloccano la **versione di prova** (le due settimane partono dal materiale completo) e la **messa online**.

### Cosa serve dal cliente, in concreto

Sono i punti dell'art. 4 del contratto. Scopo e destinatari sono già arrivati con il meeting del 2 novembre. Restano cinque cose, **entro mercoledì 9 dicembre**
per tenere il rilascio al 15 gennaio:

1. **Indirizzo email (uno o più) che riceve le richieste di contatto**: chi, in Accademia Previdenza, richiama le persone.
2. **Titolare del trattamento dei dati e informativa privacy**, con la cookie policy: sono testi legali, esclusi dal contratto. Senza il sito non va online.
3. **Avvertenze su informazione e consulenza**: il parere legale lo fornisce il cliente (detto nel meeting); noi ne mettiamo una versione provvisoria.
4. **Dominio** su cui pubblicare il sito (per esempio un sottodominio di accademiaprevidenza.it) e chi può creare il record DNS.
5. **Conferma dei contratti di lavoro da coprire**: partiamo dai 32 dei fondi di categoria COVIP, già nei dati. Serve solo un sì o le modifiche; in più, Fondosanità
   non ha il contratto di riferimento nei dati e Fopdire è nell'elenco ma assente dal dataset.

Non si chiede al cliente: il fornitore di posta (lo scegliamo noi, con mittente B.NEST, così non serve toccare il loro DNS), la rendita (se ne parla più avanti),
il marchio (resta Accademia Previdenza).

## 3. Decisioni di architettura

**D1. Seconda applicazione nello stesso pacchetto**, in `app/frontend/pubblico/`, con
entrata, configurazione Vite e tema propri. Riusa tipi, dataset e calcolatori del
comparatore per i consulenti. *Perché:* l'aggiornamento annuale dei dati COVIP è una
promessa del contratto e deve restare **un'operazione sola**. Scartate: un pacchetto
con una copia dei dati (l'aggiornamento diventa doppio) e una sezione dentro l'app dei
consulenti (mescola pubblico e login, gonfia il pacchetto, rischia di esporre funzioni
riservate).

**D2. Dati**: si importa `pensionFundsData` da `data/funds.ts`. Un livello
`datiPubblici` ne ricava la **scheda pubblica** (slug stabile, solo i campi da
mostrare) e segna i comparti **chiusi ai nuovi aderenti**, che non devono mai essere
proposti a chi cerca un fondo.

**D3. Motore del percorso**: riusa `computeShortlist` (profilo, orizzonte, rischio,
categoria contrattuale) e `calcolaSimulazione` per la stima. Le domande stanno in un
file di configurazione, non nel codice: cambiarle dopo il meeting costa minuti.

**D4. Navigazione** con indirizzi veri (`/percorso`, `/fondo/<slug>`), tramite un
piccolo router sulla History API, senza dipendenze nuove. Il sito non ha login.

**D5. Backend**: un router nuovo nel servizio esistente, `POST /api/pubblico/contatto`,
con validazione, campo trappola, tempo minimo di compilazione, limite per indirizzo IP e
**consenso esplicito** registrato con la versione dell'informativa. L'invio passa da
un'interfaccia `InvioEmail` con due implementazioni (SMTP e console). Oggi il backend
**non sa inviare email**: le "email" del servizio notifiche sono simulate.
*Scelta di principio:* non si conservano dati personali oltre l'invio; se l'invio
fallisce l'utente riprova.

**D6. Hosting**: un target Firebase nuovo per il pubblico, con un sito di prova e uno di
produzione nel progetto `accademia-previdenza`. Il dominio del cliente si aggiunge alla
fine e va nelle origini ammesse dal CORS.

**D7. Modo di scrivere**: i risultati sono presentati come *fondi che corrispondono ai
criteri indicati*, non come raccomandazioni. Il parere legale sul confine tra
informazione e consulenza è escluso dal contratto e resta del cliente, ma la
formulazione dell'interfaccia non deve contraddirlo.

## 4. Fasi

Ogni fase finisce solo quando i controlli indicati passano.

**F0. Fondamenta**
* ramo di lavoro, struttura `pubblico/`, configurazione Vite e Tailwind, tema Accademia;
* il sito parte in locale e la build di produzione passa;
* *fatto quando:* `vite build` genera `dist-pubblico` e la pagina iniziale mostra la grafica Accademia.

**F1. Dati pubblici**
* scheda pubblica per ognuno dei 489 comparti, con slug univoco e stabile;
* comparti chiusi ai nuovi aderenti marcati; fondi di categoria associati al contratto;
* *fatto quando:* test automatici su 489 schede, slug tutti diversi, ogni comparto chiuso riconosciuto.

**F2. Motore del percorso a tre domande**
* domande in configurazione, mappate sul profilo già usato dal comparatore;
* esclusione dei comparti chiusi; fondo di categoria trattato a parte;
* *fatto quando:* test su profili tipo (giovane prudente, 50enne dinamico, metalmeccanico, autonomo) con esiti spiegabili.

**F3. Risultati**
* elenco dei fondi con costi (ISC all'orizzonte giusto) e stima della pensione;
* avviso sul fondo di categoria legato al contratto scelto;
* *fatto quando:* la stima coincide con quella del simulatore dei consulenti a parità di input.

**F4. Schede pubbliche ed elenco**
* pagina di ogni comparto, elenco con ricerca e filtri essenziali;
* *fatto quando:* si apre ognuna delle 489 schede e nessuna mostra un campo vuoto o grezzo.

**F5. Richiesta di ricontatto**
* modulo (nome, recapito, messaggio, consenso), invio, pagina di conferma, errori chiari;
* *fatto quando:* una richiesta di prova arriva davvero all'indirizzo configurato e gli abusi vengono fermati.

**F6. Grafica e accessibilità**
* tema Accademia completo, da telefono e da computer, contrasti e tastiera verificati;
* pagine legali con i testi forniti dal cliente;
* *fatto quando:* controllo su schermi piccoli e grandi e lettura da tastiera senza intoppi.

**F7. Versione di prova**
* messa online su sito di prova, elenco di verifica per il cliente, consegna scritta;
* *fatto quando:* il cliente riceve il link e i 10 giorni lavorativi decorrono.

**F8. Correzioni e rilascio**
* un giro di correzioni, dominio, produzione, controllo in rete;
* *fatto quando:* sito online sul dominio del cliente entro il 15 gennaio 2027.

## 5. Calendario critico

Si lavora all'indietro dal 15 gennaio 2027, con le festività italiane (8/12, 25/12,
26/12, 1/1, 6/1) e un giro di correzioni di 4 giorni lavorativi:

| Tappa | Data |
| --- | --- |
| Rilascio in produzione | venerdì 15 gennaio 2027 |
| Fine dei 10 giorni di verifica del cliente | lunedì 11 gennaio |
| **Consegna della versione di prova, al più tardi** | **mercoledì 23 dicembre** |
| **Materiale completo dal cliente, al più tardi** | ~~mercoledì 9 dicembre~~ superata; ora **venerdì 18 dicembre**: la prova è quasi pronta e integrare il materiale richiede 2-3 giorni |
| Giorni lavorativi di sviluppo da lunedì 23/11 | 19 fino al 18/12 |

Se il materiale arriva dopo il 9 dicembre il contratto sposta il rilascio di pari
durata: conviene dirlo al cliente adesso, con questa data.

## 6. Rischi e punti da non sbagliare

* **Chiusi ai nuovi aderenti.** Proporne uno a un utente che cerca un fondo è un errore
  grave. Controllo automatico su tutti i 489 comparti.
* **Fondo di categoria.** L'associazione contratto-fondo deve essere esatta e coprire solo
  i contratti indicati dal cliente. Si parte dai dati del repository, ogni riga è da
  validare con lui.
* **Informazione e consulenza.** Vedi D7. Il testo dei disclaimer lo fornisce il cliente.
* **Dati personali.** Il sito raccoglie nome e recapito di persone: Accademia è titolare,
  B.NEST è responsabile del trattamento. **L'atto di nomina ex art. 28 GDPR non è ancora
  scritto** e serve prima della messa online.
* **Consegna delle email.** Il mittente deve avere SPF e DKIM, altrimenti le richieste
  finiscono in spam. Va deciso il fornitore di posta prima di F5.
* **Dati COVIP.** Lo script di aggiornamento ha le colonne fissate sui file di fine 2025:
  se COVIP cambia il formato, l'aggiornamento annuale costa mezza giornata in più.
* **Prestazioni.** 489 schede e il dataset nel browser: controllare peso e tempo di
  caricamento da telefono.

## 7. Cosa serve da Giovanni e dal cliente

1. La **trascrizione del meeting** (o le risposte): scopo e destinatari, le tre domande
   del percorso, i contratti di lavoro da coprire.
2. Se il sito deve mostrare il **rating** Accademia (classi A-E) o solo costi e rendimenti.
3. L'**indirizzo email** per le richieste di contatto e quali dati chiedere nel modulo.
4. **Titolare dei dati e informativa privacy**, e i testi dei disclaimer.
5. Il **dominio**.
6. Decisione sul **fornitore di posta** (vedi D5 e i rischi).

## Avanzamento

* [x] F0 Fondamenta (21/11/2026): sito in `app/frontend/pubblico/`, tema Accademia, router, build `dist-pubblico` pulita, 13 test del router
* [x] F1 Dati pubblici (21/11/2026): 489 schede con slug univoco, 96 comparti chiusi riconosciuti, 34 test. Lacune nei dati da completare con il cliente: Fondosanità (3 comparti) senza contratto di riferimento; Fopdire presente nell'elenco dei fondi di categoria ma assente dal dataset; 12 comparti senza dati sui costi
* [x] F2 Motore del percorso (21/11/2026): domande in configurazione, punteggio proprio con costi all'orizzonte giusto, chiusi e negoziali esclusi dal generale, fondo di categoria a parte, 35 test. Da confrontare con il cliente: per un prudente a 7 anni i primi sono garantiti PIP con rating D/E, effetto del bonus alla categoria garantita nella configurazione
* [x] F3 Risultati (22/11/2026): percorso a tre domande, risultati numerati con voto a stelle, costi all'orizzonte, fondo di categoria, stima in euro di oggi con TFR e datore, classifica. Resta aperta la rendita (vedi decisioni)
* [x] F4 Schede ed elenco (21/11/2026): elenco con ricerca, filtri e ordinamento (393 comparti aperti, 489 con i chiusi), scheda di ognuno dei 489 comparti provata una per una, link diretti e tasto indietro funzionanti, 125 test in 6 file. Da fare con il cliente: se mostrare il rating; 8 documenti di Cattolica Previdenza sono su http
* [x] F5 Richiesta di ricontatto (22/11/2026): modulo con nome, email e telefono obbligatori e consenso, rotta `POST /api/pubblico/contatto`, invio SMTP, nessun dato personale conservato né nei log, difese contro gli abusi, 113 test. Resta da scegliere il fornitore di posta e da avere l'indirizzo di destinazione e il testo dell'informativa
* [x] F6 Grafica e accessibilità (22/11/2026): pacchetto iniziale da 666 a 206 kB (dataset caricato a parte), font ospitato (niente richieste a Google), axe su 12 pagine a due larghezze senza violazioni, focus al cambio pagina, pagine legali provvisorie, intestazioni di sicurezza e noindex nella prova
* [~] F7 Versione di prova (22/11/2026): online su https://accademia-previdenza-pubblico-test.web.app con backend di test in modalità prova (richiesta accettata ma non inviata). Elenco di verifica per il cliente in `docs/VERIFICA_CLIENTE_COMPARATORE_PUBBLICO.md`. La consegna formale, che fa partire i 10 giorni lavorativi, aspetta il materiale del cliente
* [ ] F8 Correzioni e rilascio

## Configurazione del sito pubblico (backend)

Variabili `APP_PUBBLICO_*` documentate in `app/backend/config/pubblico.py`. Il servizio resta **spento** finché non sono impostate: la rotta
risponde 503 `non_configurato` e il modulo lo dice all'utente. La password SMTP va solo in Secret Manager (`APP_PUBBLICO_SMTP_PASSWORD`),
mai in `env_*.json`. Per il sito pubblico servono anche: la sua origine in `APP_CORS_ORIGINS` e `VITE_API_BASE` in fase di build.

## Temi aperti, da affrontare

* **GDPR.** Il sito raccoglie nome, email e telefono: Accademia è titolare, B.NEST responsabile del trattamento. L'atto di nomina ex art. 28
  non è ancora scritto ed è condizione per la messa online. Si decide insieme.
* **Rendita.** Segnalata, da chiedere al cliente più in là (decisione del 22/11/2026). Le tavole dei coefficienti sono contenuto per abbonati
  nel comparatore dei consulenti (`/api/rendite/{albo}`); nel meeting la rendita è stata elencata tra le cose del sito pubblico. Servirebbe calcolarla
  sul server restituendo solo il risultato, senza esporre le tavole. La stima pubblica si ferma per ora al capitale.
* **Scala del voto.** Per il pubblico il voto usa una scala più morbida (`pubblico/dati/votoPubblico.ts`): la mediana passa da 0,9 a 3,5 su 10, il massimo
  resta 9,7, nessun comparto scende sotto 2 e l'ordine dei comparti non cambia. Il voto grezzo, quello dei consulenti, resta in `punteggioGrezzo`.
  I nodi della scala sono una tabella sola, da ritoccare. Resta da decidere se il voto entri nel punteggio del percorso: oggi il percorso ordina
  per costi e rendimenti all'orizzonte dell'utente, e un comparto in seconda posizione può avere un voto basso.
* **Fornitore di posta** per le richieste di contatto, con SPF e DKIM sul mittente.

## Versione di prova: come si rilascia

* Sito Firebase `accademia-previdenza-pubblico-test`, target `pubblicotest`. Rilascio: `scripts/deploy/deploy_frontend_pubblico.sh --env pubblico-test`
  (configurazione da `infra/deploy/environments/pubblico-test.env.example`).
* Backend di test: `APP_PUBBLICO_ENABLED=true` e `APP_PUBBLICO_MODALITA_PROVA=true`; l'origine del sito è in `APP_CORS_ORIGINS`.
  **`APP_PUBBLICO_MODALITA_PROVA` non va mai impostata in produzione** (un test lo verifica su `env_prod.json`).
* Nessun cookie, nessun tracciamento e nessuna richiesta a server di terzi: il sito carica solo risorse proprie e, al momento dell'invio del modulo,
  il backend. La politica di sicurezza dei contenuti (CSP) lo impone.
* Per la produzione: un secondo sito Firebase, `APP_CORS_ORIGINS` col dominio del cliente, `VITE_API_BASE` di produzione, CSP con l'indirizzo del backend
  di produzione, destinatari e posta reali al posto della modalità prova.

## Aggiornamento del 10/12/2026: interfaccia e calendario

* Intestazione fissa e compatta (da 169 a 61 px su telefono) con il pulsante "Parla con un consulente" sempre visibile, che porta con sé
  provenienza e risposte; menu a scomparsa su telefono, accessibile da tastiera.
* Home più orientata alla conversione, solo con affermazioni vere: gratuito, senza registrazione, 489 comparti, fonte COVIP, stima in euro di oggi.
* Risultati su telefono: riepilogo in una riga, stima in un pannello chiuso, il primo fondo compare nella prima schermata. Filtri di elenco e
  classifica dietro un pulsante su telefono.
* Verifiche automatiche dell'interfaccia in `scripts/pubblico/verifica_interfaccia.py` (axe a 320, 375, 390 e 1366 px con WCAG 2.2 AA, menu da
  tastiera, percorsi tipo, modulo con backend finto): 31 controlli superati.
* Il messaggio a Paolo presenta il sito come **anteprima di lavoro**, non come consegna formale della prova: i 10 giorni lavorativi di verifica
  (art. 5) partono dalla consegna formale, quando privacy e testi legali saranno quelli definitivi.
