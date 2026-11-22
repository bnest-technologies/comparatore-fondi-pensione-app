import { DOMANDE, type Orizzonte, type Rischio, type Risposte, type Situazione } from './domande';
import { contrattoPerId } from '../dati/fondiDiCategoria';

/**
 * Le risposte e i parametri della stima vivono nell'indirizzo (/risultati?s=autonomo&o=lungo...):
 * cosi un risultato si puo ricaricare, salvare o mandare a qualcuno. Si accetta solo cio che e
 * valido, il resto si ignora: un indirizzo manomesso non puo rompere la pagina.
 */
const SITUAZIONI = DOMANDE.situazione.opzioni.map((o) => o.valore) as readonly Situazione[];
const ORIZZONTI = DOMANDE.orizzonte.opzioni.map((o) => o.valore) as readonly Orizzonte[];
const RISCHI = DOMANDE.rischio.opzioni.map((o) => o.valore) as readonly Rischio[];

export function risposteDaRicerca(ricerca: string): Risposte {
  const q = new URLSearchParams(ricerca);
  const s = q.get('s'), o = q.get('o'), r = q.get('r'), c = q.get('c');
  const risposte: Risposte = {};
  if (s && (SITUAZIONI as readonly string[]).includes(s)) risposte.situazione = s as Situazione;
  if (o && (ORIZZONTI as readonly string[]).includes(o)) risposte.orizzonte = o as Orizzonte;
  if (r && (RISCHI as readonly string[]).includes(r)) risposte.rischio = r as Rischio;
  if (c && contrattoPerId(c)) risposte.contratto = c;
  return risposte;
}

export type ParametriStimaUrl = { contributoMensile: number; ral: number; versaTfr: boolean; contributoDatorePerc: number };

/** Valori di esempio: l'utente li modifica. Prudenti: il TFR non e preselezionato. */
export const STIMA_PREDEFINITA: ParametriStimaUrl = { contributoMensile: 100, ral: 28000, versaTfr: false, contributoDatorePerc: 0 };

const limita = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const numero = (v: string | null, predefinito: number, min: number, max: number) => {
  if (v === null || v.trim() === '') return predefinito;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? limita(n, min, max) : predefinito;
};

export function stimaDaRicerca(ricerca: string): ParametriStimaUrl {
  const q = new URLSearchParams(ricerca);
  return {
    contributoMensile: numero(q.get('m'), STIMA_PREDEFINITA.contributoMensile, 0, 5000),
    ral: numero(q.get('ral'), STIMA_PREDEFINITA.ral, 0, 500000),
    versaTfr: q.get('tfr') === '1',
    contributoDatorePerc: numero(q.get('dp'), STIMA_PREDEFINITA.contributoDatorePerc, 0, 10),
  };
}

export function ricercaDaRisposte(r: Risposte, stima?: ParametriStimaUrl): string {
  const q = new URLSearchParams();
  if (r.situazione) q.set('s', r.situazione);
  if (r.orizzonte) q.set('o', r.orizzonte);
  if (r.rischio) q.set('r', r.rischio);
  if (r.contratto) q.set('c', r.contratto);
  if (stima) {
    if (stima.contributoMensile !== STIMA_PREDEFINITA.contributoMensile) q.set('m', String(stima.contributoMensile));
    if (stima.ral !== STIMA_PREDEFINITA.ral) q.set('ral', String(stima.ral));
    if (stima.versaTfr) q.set('tfr', '1');
    if (stima.contributoDatorePerc !== STIMA_PREDEFINITA.contributoDatorePerc) q.set('dp', String(stima.contributoDatorePerc));
  }
  const testo = q.toString();
  return testo ? `?${testo}` : '';
}
