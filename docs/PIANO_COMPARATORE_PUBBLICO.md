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
| Marchio e dominio | **aperto**: marchio nuovo per il retail (ipotesi "punto pensione", "fondo pensione per te"), probabilmente non "Accademia Previdenza" | nome e logo in un punto solo; un marchio nuovo è escluso dal contratto |

Ancora non ricevuti: email di destinazione dei contatti, titolare dei dati e informativa privacy, dominio, elenco finale dei contratti.
Nessuno blocca la costruzione; bloccano la **versione di prova** (le due settimane partono dal materiale completo) e la **messa online**.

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
| **Materiale completo dal cliente, al più tardi** | **mercoledì 9 dicembre** |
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
* [ ] F6 Grafica e accessibilità
* [ ] F7 Versione di prova
* [ ] F8 Correzioni e rilascio

## Configurazione del sito pubblico (backend)

Variabili `APP_PUBBLICO_*` documentate in `app/backend/config/pubblico.py`. Il servizio resta **spento** finché non sono impostate: la rotta
risponde 503 `non_configurato` e il modulo lo dice all'utente. La password SMTP va solo in Secret Manager (`APP_PUBBLICO_SMTP_PASSWORD`),
mai in `env_*.json`. Per il sito pubblico servono anche: la sua origine in `APP_CORS_ORIGINS` e `VITE_API_BASE` in fase di build.

## Temi aperti, da affrontare

* **GDPR.** Il sito raccoglie nome, email e telefono: Accademia è titolare, B.NEST responsabile del trattamento. L'atto di nomina ex art. 28
  non è ancora scritto ed è condizione per la messa online. Si decide insieme.
* **Rendita.** Le tavole dei coefficienti sono contenuto per abbonati nel comparatore dei consulenti (`/api/rendite/{albo}`). Nel meeting la
  rendita è stata elencata tra le cose del sito pubblico: servirebbe calcolarla sul server restituendo solo il risultato, senza esporre le tavole.
  La stima pubblica si ferma per ora al capitale.
* **Punteggio e voto.** Il percorso ordina per costi e rendimenti all'orizzonte dell'utente; il voto a stelle misura rendimenti meno costi.
  Un comparto in seconda posizione può avere un voto basso: da decidere se il voto entra nel punteggio.
* **Marchio e dominio.** Vedi sezione 2.
* **Fornitore di posta** per le richieste di contatto, con SPF e DKIM sul mittente.
