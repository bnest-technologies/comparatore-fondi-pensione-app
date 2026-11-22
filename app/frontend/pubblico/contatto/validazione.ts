/**
 * Modulo "parla con un consulente": regole di validazione e costruzione della richiesta.
 * Sono le stesse del backend (routes/pubblico.py): il controllo vero e li, qui serve a dire subito
 * all'utente cosa correggere.
 */
export type Modulo = { nome: string; email: string; telefono: string; messaggio: string; consenso: boolean };
export type Errori = Partial<Record<keyof Modulo, string>>;

export const MODULO_VUOTO: Modulo = { nome: '', email: '', telefono: '', messaggio: '', consenso: false };

/**
 * Versione dell'informativa privacy che l'utente accetta. Va aggiornata quando il cliente consegna
 * il testo definitivo: viene inviata col consenso, cosi si sa cosa e stato accettato.
 */
export const VERSIONE_INFORMATIVA = 'bozza-2026-11';

const EMAIL = /^[^\s@<>()\[\]\\,;:"]+@[^\s@<>()\[\]\\,;:"]+\.[^\s@<>()\[\]\\,;:"]{2,}$/;
const CARATTERI_TELEFONO = /^[0-9+()\-\s.]+$/;

export function valida(m: Modulo): Errori {
  const errori: Errori = {};
  const nome = m.nome.replace(/\s+/g, ' ').trim();
  if (nome.length < 2) errori.nome = 'Scrivi il tuo nome.';
  else if (nome.length > 100) errori.nome = 'Il nome è troppo lungo.';

  const email = m.email.trim();
  if (!email) errori.email = 'Scrivi la tua email.';
  else if (email.length > 254 || !EMAIL.test(email)) errori.email = 'Controlla l\'email: sembra incompleta.';

  const telefono = m.telefono.trim();
  const cifre = (telefono.match(/\d/g) ?? []).length;
  if (!telefono) errori.telefono = 'Scrivi il tuo numero di telefono.';
  else if (!CARATTERI_TELEFONO.test(telefono) || cifre < 6 || cifre > 15 || telefono.length > 25) {
    errori.telefono = 'Controlla il numero: usa solo cifre, spazi e il segno + iniziale.';
  }

  if (m.messaggio.length > 1000) errori.messaggio = 'Il messaggio è troppo lungo: al massimo 1000 caratteri.';
  if (!m.consenso) errori.consenso = 'Per essere ricontattato serve il tuo consenso al trattamento dei dati.';
  return errori;
}

export type ContestoRichiesta = {
  /** pagina da cui arriva l'utente, es. "/fondo/fpn-1-crescita" */
  origine: string;
  /** risposte al percorso: s, o, r, c */
  contesto: Record<string, string>;
  /** campo trappola, deve restare vuoto */
  sitoWeb: string;
  msCompilazione: number;
};

export function costruisciRichiesta(m: Modulo, c: ContestoRichiesta) {
  return {
    nome: m.nome.replace(/\s+/g, ' ').trim(),
    email: m.email.trim(),
    telefono: m.telefono.trim(),
    messaggio: m.messaggio.trim(),
    consenso: m.consenso === true,
    consenso_versione: VERSIONE_INFORMATIVA,
    origine: c.origine.slice(0, 200),
    contesto: c.contesto,
    sito_web: c.sitoWeb,
    ms_compilazione: Math.max(0, Math.round(c.msCompilazione)),
  };
}

/** L'origine arriva dall'indirizzo: si accetta solo un percorso interno del sito, mai un indirizzo esterno. */
export function origineSicura(valore: string | null): string {
  if (!valore || !valore.startsWith('/') || valore.startsWith('//') || /[\s\\<>]/.test(valore)) return '';
  return valore.slice(0, 200);
}
