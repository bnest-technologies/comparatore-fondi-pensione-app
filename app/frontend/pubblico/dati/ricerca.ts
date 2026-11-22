import type { FundCategory, FundType } from '../../types';
import type { SchedaPubblica } from './schedaPubblica';

/**
 * Ricerca e filtri dell'elenco dei fondi. Logica pura, senza React, provata con test.
 */
export type Ordine = 'nome' | 'costo' | 'rendimento' | 'recente' | 'voto';

export type Filtri = {
  testo: string;
  tipo: FundType | 'tutti';
  categoria: FundCategory | 'tutte';
  /** I comparti chiusi ai nuovi iscritti si vedono solo se lo si chiede */
  includiChiusi: boolean;
  ordine: Ordine;
};

export const FILTRI_INIZIALI: Filtri = { testo: '', tipo: 'tutti', categoria: 'tutte', includiChiusi: false, ordine: 'nome' };

/** Minuscolo, senza accenti e senza punteggiatura: "FONDOSANITA'" e "Fondo Sanità" si equivalgono. */
export function normalizza(testo: string): string {
  return testo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const ultimiSeNulli = (a: number | null, b: number | null, crescente: boolean): number => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return crescente ? a - b : b - a;
};

export function filtra(schede: readonly SchedaPubblica[], filtri: Filtri): SchedaPubblica[] {
  const parole = normalizza(filtri.testo).split(' ').filter(Boolean);
  const risultato = schede.filter((s) => {
    if (!filtri.includiChiusi && s.chiusoNuoviAderenti) return false;
    if (filtri.tipo !== 'tutti' && s.tipo !== filtri.tipo) return false;
    if (filtri.categoria !== 'tutte' && s.categoria !== filtri.categoria) return false;
    if (parole.length === 0) return true;
    const pagliaio = normalizza(`${s.fondo} ${s.comparto} ${s.societa ?? ''}`);
    return parole.every((p) => pagliaio.includes(p));
  });

  const nome = (a: SchedaPubblica, b: SchedaPubblica) => a.fondo.localeCompare(b.fondo, 'it') || a.comparto.localeCompare(b.comparto, 'it');
  if (filtri.ordine === 'costo') return result(risultato, (a, b) => ultimiSeNulli(a.isc.a10, b.isc.a10, true) || nome(a, b));
  if (filtri.ordine === 'voto') return result(risultato, (a, b) => ultimiSeNulli(a.voto.punteggio, b.voto.punteggio, false) || nome(a, b));
  if (filtri.ordine === 'recente') return result(risultato, (a, b) => ultimiSeNulli(a.rendimenti.a1, b.rendimenti.a1, false) || nome(a, b));
  if (filtri.ordine === 'rendimento') return result(risultato, (a, b) => ultimiSeNulli(a.rendimenti.a10, b.rendimenti.a10, false) || nome(a, b));
  return result(risultato, nome);
}

const result = <T,>(lista: T[], confronto: (a: T, b: T) => number): T[] => [...lista].sort(confronto);
