/**
 * Le tre domande del percorso guidato, in un file di configurazione: cambiare testi,
 * opzioni o valori dopo il meeting con il cliente non richiede di toccare il motore.
 *
 * Fonte: meeting con il cliente del 2/11/2026. Destinatari in ordine di priorita: autonomi
 * (anche forfettari), giovani al primo impiego, dipendenti con fondo di categoria. Il percorso
 * e i testi cambiano da un gruppo all'altro (TESTI_GRUPPO).
 */
export type Situazione = 'autonomo' | 'primo-impiego' | 'dipendente' | 'altro';

/** Chi ha un contratto collettivo puo avere un fondo di categoria: gli si chiede il contratto. */
export const SITUAZIONI_CON_CONTRATTO: readonly Situazione[] = ['dipendente', 'primo-impiego'];
export type Orizzonte = 'breve' | 'medio' | 'lungo';
export type Rischio = 'basso' | 'medio' | 'alto';

export type Risposte = {
  situazione?: Situazione;
  /** Solo per chi e dipendente: id del contratto (vedi dati/fondiDiCategoria). Facoltativo. */
  contratto?: string;
  orizzonte?: Orizzonte;
  rischio?: Rischio;
};

/** Anni di versamento che rappresentano ciascuna risposta sull'orizzonte. */
export const ORIZZONTE_ANNI: Record<Orizzonte, number> = { breve: 7, medio: 15, lungo: 28 };

export const DESCRIZIONE_ORIZZONTE: Record<Orizzonte, string> = {
  breve: 'inferiore ai 10 anni',
  medio: 'tra i 10 e i 20 anni',
  lungo: 'superiore ai 20 anni',
};

type Opzione<V extends string> = { valore: V; etichetta: string; aiuto?: string };

export const DOMANDE = {
  situazione: {
    id: 'situazione',
    testo: 'Qual è la tua situazione lavorativa?',
    opzioni: [
      { valore: 'autonomo', etichetta: 'Lavoro in proprio: autonomo, libero professionista o forfettario' },
      { valore: 'primo-impiego', etichetta: 'Ho iniziato da poco a lavorare, è il mio primo impiego' },
      { valore: 'dipendente', etichetta: 'Lavoro come dipendente' },
      { valore: 'altro', etichetta: 'Altro (non occupato, altra situazione)' },
    ] satisfies Opzione<Situazione>[],
    /** Domanda collegata, mostrata a chi ha un contratto collettivo (SITUAZIONI_CON_CONTRATTO) */
    contratto: {
      testo: 'A quale contratto o settore appartiene il tuo lavoro?',
      aiuto: 'Serve a segnalarti il fondo di categoria collegato al tuo contratto. Puoi saltare questa domanda.',
    },
  },
  orizzonte: {
    id: 'orizzonte',
    testo: 'Tra quanto tempo pensi di andare in pensione?',
    opzioni: [
      { valore: 'breve', etichetta: 'Meno di 10 anni' },
      { valore: 'medio', etichetta: 'Tra 10 e 20 anni' },
      { valore: 'lungo', etichetta: 'Più di 20 anni' },
    ] satisfies Opzione<Orizzonte>[],
  },
  rischio: {
    id: 'rischio',
    testo: 'Come vivresti un periodo in cui il valore dei tuoi risparmi scende?',
    opzioni: [
      { valore: 'basso', etichetta: 'Preferisco evitare le oscillazioni, anche se rendo meno' },
      { valore: 'medio', etichetta: 'Accetto oscillazioni moderate per avere qualcosa in più' },
      { valore: 'alto', etichetta: 'Accetto anche oscillazioni forti: guardo al lungo periodo' },
    ] satisfies Opzione<Rischio>[],
  },
} as const;

/**
 * Testi dei risultati per gruppo di destinatari. Sono una prima stesura da far rivedere al
 * cliente: descrivono, non raccomandano.
 */
export const TESTI_GRUPPO: Record<Situazione, { titolo: string; introduzione: string }> = {
  autonomo: {
    titolo: 'Fondi pensione per chi lavora in proprio',
    introduzione:
      "Se lavori in proprio non c'è un datore di lavoro che versa per te e non c'è il TFR: contano quanto decidi di mettere da parte e quanto costa il fondo. Questi sono i fondi che corrispondono alle tue risposte.",
  },
  'primo-impiego': {
    titolo: 'Fondi pensione per chi inizia a lavorare',
    introduzione:
      'Chi comincia presto ha molti anni di versamenti davanti: nel tempo i rendimenti si sommano a quanto versi. Questi sono i fondi che corrispondono alle tue risposte; se il tuo contratto prevede un fondo di categoria, lo trovi segnalato a parte.',
  },
  dipendente: {
    titolo: 'Fondi pensione per i lavoratori dipendenti',
    introduzione:
      'Come dipendente puoi destinare il TFR a un fondo pensione e, se il tuo contratto lo prevede, ricevere anche un contributo dal datore di lavoro. Questi sono i fondi che corrispondono alle tue risposte.',
  },
  altro: {
    titolo: 'I fondi che corrispondono alle tue risposte',
    introduzione: 'Ecco i fondi che corrispondono alle tue risposte, dal più al meno adatto.',
  },
};

/** Etichette brevi per il riepilogo delle risposte nei risultati (su telefono lo spazio e poco). */
export const ETICHETTE_BREVI = {
  situazione: { autonomo: 'Lavoro in proprio', 'primo-impiego': 'Primo impiego', dipendente: 'Dipendente', altro: 'Altra situazione' },
  orizzonte: { breve: 'Pensione tra meno di 10 anni', medio: 'Pensione tra 10-20 anni', lungo: 'Pensione tra più di 20 anni' },
  rischio: { basso: 'Prudente', medio: 'Equilibrato', alto: 'Dinamico' },
} as const satisfies { situazione: Record<Situazione, string>; orizzonte: Record<Orizzonte, string>; rischio: Record<Rischio, string> };

/** Vero quando le tre domande hanno una risposta (il contratto e facoltativo). */
export const eCompleto = (r: Risposte): boolean => Boolean(r.situazione && r.orizzonte && r.rischio);
