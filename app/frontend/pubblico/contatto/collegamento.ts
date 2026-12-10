/**
 * Indirizzo della pagina di contatto a partire dalla pagina in cui si trova l'utente: porta con se la
 * provenienza (`da`) e le risposte al percorso (s, o, r, c), cosi il consulente riceve il contesto anche
 * quando si clicca il pulsante dell'intestazione.
 */
const CHIAVI_RISPOSTE = ['s', 'o', 'r', 'c'] as const;

export function collegamentoContatto(percorso: string, ricerca: string): string {
  const dentro = new URLSearchParams(ricerca);
  const fuori = new URLSearchParams();
  for (const k of CHIAVI_RISPOSTE) {
    const v = dentro.get(k);
    if (v) fuori.set(k, v);
  }
  if (percorso.startsWith('/') && percorso !== '/contatto') fuori.set('da', percorso);
  const testo = fuori.toString();
  return `/contatto${testo ? `?${testo}` : ''}`;
}
