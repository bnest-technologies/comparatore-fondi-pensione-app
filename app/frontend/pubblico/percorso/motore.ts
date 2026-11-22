import type { PensionFund, RiskPreference } from '../../types';
import computeShortlist from '../../utils/fundShortlist';
import { pensionFundsData } from '../../data/funds';
import { FUND_LOGIC_CONFIG } from '../../config/fundLogicConfig';
import { SCHEDE, eProponibile, schedaPerSlug, type SchedaPubblica } from '../dati/schedaPubblica';
import { CONTRATTI, contrattoPerId, type ContrattoRiferimento } from '../dati/fondiDiCategoria';
import { percentuale } from '../dati/formati';
import { DESCRIZIONE_ORIZZONTE, ORIZZONTE_ANNI, SITUAZIONI_CON_CONTRATTO, eCompleto, type Orizzonte, type Rischio, type Risposte } from './domande';

/**
 * Motore del percorso: dalle tre risposte ai fondi che le corrispondono.
 *
 * Il punteggio e quello del comparatore per i consulenti (utils/fundShortlist), cosi i due siti
 * ragionano allo stesso modo: categoria adatta all'orizzonte, costo all'orizzonte dell'utente e
 * rendimento a 10 anni normalizzati sui candidati, piccolo scarto per la propensione al rischio.
 *
 * Regole proprie del pubblico, applicate prima del punteggio:
 *   - i fondi negoziali non entrano nell'elenco generale (ci si iscrive solo se si e del
 *     settore): stanno in un avviso a parte, per chi indica il proprio contratto.
 * I comparti chiusi ai nuovi aderenti li esclude gia il punteggio, per tutti.
 */
export type AnniIsc = 2 | 5 | 10 | 35;

export type Consiglio = {
  scheda: SchedaPubblica;
  /** Orizzonte di costo mostrato (a 2, 5, 10 o 35 anni), il piu vicino a quello dell'utente che abbia un dato */
  iscAnni: AnniIsc | null;
  isc: number | null;
  /** Perche il comparto corrisponde alle risposte, in frasi brevi e verificabili sui dati */
  motivi: string[];
};

export type FondoDiCategoria = {
  contratto: ContrattoRiferimento;
  comparti: readonly SchedaPubblica[];
  /** Il comparto del fondo che meglio corrisponde alle risposte, se i dati lo permettono */
  consigliato: SchedaPubblica | null;
};

export type Esito = {
  completo: boolean;
  orizzonteAnni: number | null;
  consigliati: Consiglio[];
  fondoDiCategoria: FondoDiCategoria | null;
};

const RISCHIO: Record<Rischio, RiskPreference> = { basso: 'low', medio: 'medium', alto: 'high' };

const PER_ID = new Map<string, PensionFund>(pensionFundsData.map((f) => [f.id, f]));
const ESCLUSI_DAL_GENERALE = (f: PensionFund) => f.type === 'FPN' || f.chiusoNuoviAderenti === true;
const IDONEI_GENERALE: readonly PensionFund[] = pensionFundsData.filter((f) => !ESCLUSI_DAL_GENERALE(f));

/** Orizzonte di costo da mostrare: a 2, 5, 10 o 35 anni, in base agli anni di versamento. */
export function annoIsc(anni: number): AnniIsc {
  if (anni <= 3.5) return 2;
  if (anni <= 7.5) return 5;
  if (anni <= 22.5) return 10;
  return 35;
}

const CHIAVE_ISC: Record<AnniIsc, keyof SchedaPubblica['isc']> = { 2: 'a2', 5: 'a5', 10: 'a10', 35: 'a35' };
const ORDINE_ISC: readonly AnniIsc[] = [2, 5, 10, 35];

/** Costo al miglior orizzonte disponibile: quello giusto, altrimenti il piu vicino che abbia un dato. */
export function iscPerOrizzonte(scheda: SchedaPubblica, anni: number): { iscAnni: AnniIsc | null; isc: number | null } {
  const voluto = annoIsc(anni);
  const candidati = [...ORDINE_ISC].sort((a, b) => Math.abs(a - voluto) - Math.abs(b - voluto) || a - b);
  for (const a of candidati) {
    const valore = scheda.isc[CHIAVE_ISC[a]];
    if (valore !== null) return { iscAnni: a, isc: valore };
  }
  return { iscAnni: null, isc: null };
}

const quartileBasso = (valori: number[]): number | null => {
  if (valori.length < 4) return null;
  const ordinati = [...valori].sort((a, b) => a - b);
  return ordinati[Math.floor((ordinati.length - 1) * 0.25)];
};

function motiviPer(scheda: SchedaPubblica, orizzonte: Orizzonte, anni: number, soglieCosto: Map<string, number | null>): Consiglio {
  const { iscAnni, isc } = iscPerOrizzonte(scheda, anni);
  const motivi: string[] = [
    `Comparto ${scheda.categoriaEtichetta.toLowerCase()}, coerente con un orizzonte ${DESCRIZIONE_ORIZZONTE[orizzonte]}.`,
  ];
  if (isc !== null && iscAnni !== null) {
    let frase = `Costo annuo stimato del ${percentuale(isc)} su un orizzonte di ${iscAnni} anni`;
    const soglia = soglieCosto.get(scheda.categoria);
    if (soglia !== null && soglia !== undefined && isc <= soglia) frase += ', tra i più contenuti della sua categoria';
    motivi.push(`${frase}.`);
  }
  const r10 = scheda.rendimenti.a10;
  const r5 = scheda.rendimenti.a5;
  if (r10 !== null) motivi.push(`Rendimento medio annuo del ${percentuale(r10)} negli ultimi 10 anni.`);
  else if (r5 !== null) motivi.push(`Rendimento medio annuo del ${percentuale(r5)} negli ultimi 5 anni.`);
  return { scheda, iscAnni, isc, motivi };
}

export function consiglia(risposte: Risposte, opzioni: { massimo?: number } = {}): Esito {
  const { massimo = 5 } = opzioni;
  if (!eCompleto(risposte) || !risposte.orizzonte) {
    return { completo: false, orizzonteAnni: null, consigliati: [], fondoDiCategoria: null };
  }
  const orizzonte = risposte.orizzonte;
  const anni = ORIZZONTE_ANNI[orizzonte];
  const profilo = { horizonYears: anni, riskPreference: RISCHIO[risposte.rischio!], hasFpn: false } as const;

  // soglia "tra i piu contenuti": primo quartile dei costi, per categoria, sull'orizzonte mostrato
  const soglieCosto = new Map<string, number | null>();
  for (const categoria of new Set(IDONEI_GENERALE.map((f) => f.categoria))) {
    const costi = SCHEDE.filter((s) => s.categoria === categoria && eProponibile(s) && s.tipo !== 'FPN')
      .map((s) => iscPerOrizzonte(s, anni).isc)
      .filter((v): v is number => v !== null);
    soglieCosto.set(categoria, quartileBasso(costi));
  }

  const consigliati = computeShortlist(IDONEI_GENERALE as PensionFund[], { ...profilo }, { maxResults: massimo })
    .map((f) => schedaPerSlug(f.id))
    .filter((s): s is SchedaPubblica => Boolean(s))
    .map((s) => motiviPer(s, orizzonte, anni, soglieCosto));

  return {
    completo: true,
    orizzonteAnni: anni,
    consigliati,
    fondoDiCategoria: fondoDiCategoriaPer(risposte, profilo.riskPreference, anni),
  };
}

function fondoDiCategoriaPer(risposte: Risposte, rischio: RiskPreference, anni: number): FondoDiCategoria | null {
  if (!risposte.situazione || !SITUAZIONI_CON_CONTRATTO.includes(risposte.situazione) || !risposte.contratto) return null;
  const contratto = contrattoPerId(risposte.contratto);
  if (!contratto) return null;

  const dellaCategoria = contratto.comparti
    .map((s) => PER_ID.get(s.slug))
    .filter((f): f is PensionFund => Boolean(f) && f!.chiusoNuoviAderenti !== true);
  // lo stesso punteggio del resto del sito, applicato ai soli comparti del fondo
  const ordinati = computeShortlist(dellaCategoria, { horizonYears: anni, riskPreference: rischio, hasFpn: true }, { maxResults: dellaCategoria.length });
  const migliore = ordinati[0] ? schedaPerSlug(ordinati[0].id) ?? null : null;
  return { contratto, comparti: contratto.comparti, consigliato: migliore };
}

/** Elenco dei contratti tra cui scegliere nella prima domanda, in ordine alfabetico. */
export const ELENCO_CONTRATTI = CONTRATTI;

/** Soglie del punteggio, riesportate per i test: quali categorie corrispondono a quale orizzonte. */
export const categoriePerOrizzonte = (anni: number): readonly string[] =>
  (FUND_LOGIC_CONFIG.shortlist.horizonCategoryRules.find((r) => anni <= r.maxYearsInclusive) ??
    FUND_LOGIC_CONFIG.shortlist.horizonCategoryRules.at(-1)!).categories;
