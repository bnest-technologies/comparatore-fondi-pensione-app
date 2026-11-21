/**
 * Formattazione dei numeri per il pubblico: italiano, senza valori grezzi e senza
 * campi vuoti. Un dato assente diventa "non disponibile", mai una cella bianca o "null".
 */
export const NON_DISPONIBILE = 'Non disponibile';

const percentualeIt = (decimali: number) =>
  new Intl.NumberFormat('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali });

/** 1.2345 -> "1,23%"; null, undefined o NaN -> "Non disponibile". I valori sono gia in punti percentuali. */
export function percentuale(valore: number | null | undefined, decimali = 2): string {
  if (valore === null || valore === undefined || !Number.isFinite(valore)) return NON_DISPONIBILE;
  return `${percentualeIt(decimali).format(valore)}%`;
}

const euroIt = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

/** 125000 -> "125.000 €" (spazio non separabile gestito da Intl). */
export function euro(valore: number | null | undefined): string {
  if (valore === null || valore === undefined || !Number.isFinite(valore)) return NON_DISPONIBILE;
  return euroIt.format(valore);
}

/** Testo libero dai dati COVIP: spazi in eccesso tolti, vuoto -> "Non disponibile". */
export function testoOnd(valore: string | null | undefined): string {
  const pulito = (valore ?? '').replace(/\s+/g, ' ').trim();
  return pulito.length > 0 ? pulito : NON_DISPONIBILE;
}
