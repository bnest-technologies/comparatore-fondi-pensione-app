/**
 * Le tre domande del percorso guidato, in un file di configurazione: cambiare testi,
 * opzioni o valori dopo il meeting con il cliente non richiede di toccare il motore.
 *
 * Le domande sono una ipotesi di lavoro (docs/PIANO_COMPARATORE_PUBBLICO.md, sezione 2)
 * finche non si confrontano con le risposte del cliente.
 */
export type Situazione = 'dipendente' | 'autonomo' | 'altro';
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
      { valore: 'dipendente', etichetta: 'Lavoro come dipendente' },
      { valore: 'autonomo', etichetta: 'Sono un lavoratore autonomo o libero professionista' },
      { valore: 'altro', etichetta: 'Altro (non occupato, studente, altra situazione)' },
    ] satisfies Opzione<Situazione>[],
    /** Domanda collegata, mostrata solo a chi risponde "dipendente" */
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

/** Vero quando le tre domande hanno una risposta (il contratto e facoltativo). */
export const eCompleto = (r: Risposte): boolean => Boolean(r.situazione && r.orizzonte && r.rischio);
