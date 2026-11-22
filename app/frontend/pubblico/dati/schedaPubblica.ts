import type { FundCategory, FundType, PensionFund } from '../../types';
import { CATEGORY_MAP } from '../../constants';
import { ratingStarsFromScore } from '../../utils/fundRating';
import { votoPubblico } from './votoPubblico';
import { pensionFundsData } from '../../data/funds';

/**
 * Scheda pubblica di un comparto: solo cio che il sito mostra al pubblico, ricavato
 * dal dataset del comparatore per i consulenti. Non c'e una seconda copia dei dati:
 * l'aggiornamento annuale COVIP alimenta entrambi i siti.
 */
export const ETICHETTE_TIPO: Record<FundType, string> = {
  FPN: 'Fondo pensione negoziale',
  FPA: 'Fondo pensione aperto',
  PIP: 'Piano individuale pensionistico (PIP)',
};

export type SchedaPubblica = {
  /** Identificativo stabile e univoco, usato nell'indirizzo: /fondo/<slug> */
  slug: string;
  tipo: FundType;
  tipoEtichetta: string;
  fondo: string;
  comparto: string;
  societa: string | null;
  nAlbo: number;
  categoria: FundCategory;
  categoriaEtichetta: string;
  garanzia: boolean | null;
  /** Se vero il comparto non accetta nuovi iscritti: si mostra la scheda ma non lo si propone mai. */
  chiusoNuoviAderenti: boolean;
  /** Solo fondi negoziali: contratto o settore a cui il fondo e riservato. */
  contrattoRiferimento: string | null;
  /** Indicatore sintetico dei costi, in punti percentuali, a 2, 5, 10 e 35 anni. */
  isc: { a2: number | null; a5: number | null; a10: number | null; a35: number | null };
  /** Rendimenti medi annui composti, in punti percentuali. */
  rendimenti: { a1: number | null; a3: number | null; a5: number | null; a10: number | null; a20: number | null };
  costiDettaglio: PensionFund['costiDettaglio'];
  composizione: { azionario: string | null; obbligazionario: string | null };
  /**
   * Voto proprietario di Accademia Previdenza, in scala di lettura per il pubblico (da 2 a 10, vedi
   * votoPubblico.ts) e stelle a mezzi punti (da 0 a 5). L'ordine dei comparti e quello del voto dei
   * consulenti, che resta in `punteggioGrezzo`. La classe A-E non si mostra al pubblico.
   */
  voto: { punteggio: number | null; punteggioGrezzo: number | null; stelle: number | null; motivoAssenza: string | null };
  sitoWeb: string | null;
  notaInformativaUrl: string | null;
  dataInizioQuotazione: string | null;
};

export function daComparto(f: PensionFund): SchedaPubblica {
  return {
    slug: f.id,
    tipo: f.type,
    tipoEtichetta: ETICHETTE_TIPO[f.type],
    fondo: f.pip,
    comparto: f.linea,
    societa: f.societa,
    nAlbo: f.nAlbo,
    categoria: f.categoria,
    categoriaEtichetta: CATEGORY_MAP[f.categoria] ?? f.categoria,
    garanzia: f.garanzia,
    chiusoNuoviAderenti: f.chiusoNuoviAderenti === true,
    contrattoRiferimento: f.type === 'FPN' && f.categoriaContratto?.trim() ? f.categoriaContratto.trim() : null,
    isc: { a2: f.isc.isc2a, a5: f.isc.isc5a, a10: f.isc.isc10a, a35: f.isc.isc35a },
    rendimenti: {
      a1: f.rendimenti.ultimoAnno,
      a3: f.rendimenti.ultimi3Anni,
      a5: f.rendimenti.ultimi5Anni,
      a10: f.rendimenti.ultimi10Anni,
      a20: f.rendimenti.ultimi20Anni,
    },
    costiDettaglio: f.costiDettaglio,
    composizione: { azionario: f.assetAllocation.azionario, obbligazionario: f.assetAllocation.obbligazionario },
    voto: {
      punteggio: votoPubblico(f.rating?.ratingScore),
      punteggioGrezzo: f.rating?.ratingScore ?? null,
      stelle: ratingStarsFromScore(votoPubblico(f.rating?.ratingScore)),
      motivoAssenza: f.rating?.ratingScore == null ? (f.rating?.motivoEsclusione ?? 'Dati insufficienti') : null,
    },
    sitoWeb: f.sitoWeb,
    notaInformativaUrl: f.notaInformativa?.url ?? null,
    dataInizioQuotazione: f.dataInizioQuotazione,
  };
}

/** Tutte le schede, in ordine alfabetico di fondo e comparto. */
export const SCHEDE: readonly SchedaPubblica[] = pensionFundsData
  .map(daComparto)
  .sort((a, b) => a.fondo.localeCompare(b.fondo, 'it') || a.comparto.localeCompare(b.comparto, 'it'));

const PER_SLUG: ReadonlyMap<string, SchedaPubblica> = new Map(SCHEDE.map((s) => [s.slug, s]));

export function schedaPerSlug(slug: string): SchedaPubblica | undefined {
  return PER_SLUG.get(slug);
}

/** Un comparto si puo proporre a chi cerca un fondo solo se accetta nuovi iscritti. */
export const eProponibile = (s: SchedaPubblica): boolean => !s.chiusoNuoviAderenti;
