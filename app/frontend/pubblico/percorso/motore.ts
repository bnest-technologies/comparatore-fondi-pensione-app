import type { PensionFund, RiskPreference } from '../../types';
import { pensionFundsData } from '../../data/funds';
import { FUND_LOGIC_CONFIG } from '../../config/fundLogicConfig';
import { SCHEDE, eProponibile, schedaPerSlug, type SchedaPubblica } from '../dati/schedaPubblica';
import { CONTRATTI, contrattoPerId, type ContrattoRiferimento } from '../dati/fondiDiCategoria';
import { percentuale } from '../dati/formati';
import { DESCRIZIONE_ORIZZONTE, ORIZZONTE_ANNI, eCompleto, type Orizzonte, type Rischio, type Risposte } from './domande';

/**
 * Motore del percorso: dalle tre risposte ai fondi che le corrispondono.
 *
 * Punteggio (stessi pesi e regole di categoria di config/fundLogicConfig):
 *   1. si tengono i comparti della categoria adatta all'orizzonte;
 *   2. punteggio = peso costo * costo + peso rendimento * rendimento a 10 anni
 *      + un piccolo scarto di coerenza con la propensione al rischio;
 *   3. costo e rendimento si normalizzano sui soli candidati (0 = peggiore, 1 = migliore) e il
 *      costo e quello all'orizzonte dell'utente (2, 5, 10 o 35 anni), lo stesso che si mostra.
 * Un dato mancante vale 0: chi non ha dati non passa avanti.
 *
 * Regole proprie del pubblico:
 *   - i comparti chiusi ai nuovi aderenti non vengono mai proposti;
 *   - i fondi negoziali non entrano nell'elenco generale (ci si iscrive solo se si e del
 *     settore): stanno in un avviso a parte, per chi indica il proprio contratto.
 *
 * Non si riusa computeShortlist del comparatore per i consulenti perche li' costo e rendimento
 * spostano il punteggio di meno dell'1% (il valore 999 dei dati mancanti schiaccia la
 * normalizzazione) e il costo e sempre quello a 35 anni, anche per chi ne ha 7 davanti.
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

const normalizza = (v: number, min: number, max: number): number => (max === min ? 0.5 : (v - min) / (max - min));

/** Ordina i comparti dal piu al meno corrispondente alle risposte. Deterministico. */
function classifica(funds: readonly PensionFund[], rischio: RiskPreference, anni: number): PensionFund[] {
  const cfg = FUND_LOGIC_CONFIG.shortlist;
  const categorie = categoriePerOrizzonte(anni);
  const candidati = funds.filter((f) => categorie.some((c) => (f.categoria ?? '').toString().toUpperCase().includes(c)));

  const costoDi = (f: PensionFund): number | null => {
    const scheda = schedaPerSlug(f.id);
    return scheda ? iscPerOrizzonte(scheda, anni).isc : null;
  };
  const costi = candidati.map(costoDi).filter((v): v is number => v !== null);
  const rendimenti = candidati.map((f) => f.rendimenti.ultimi10Anni).filter((v): v is number => v !== null);
  const [minC, maxC] = [Math.min(...costi), Math.max(...costi)];
  const [minR, maxR] = [Math.min(...rendimenti), Math.max(...rendimenti)];
  const appetito = cfg.riskPreferenceMap[rischio] ?? cfg.riskPreferenceMap.medium;

  const punteggio = (f: PensionFund): number => {
    const costo = costoDi(f);
    const rend = f.rendimenti.ultimi10Anni;
    const costScore = costo === null ? 0 : 1 - normalizza(costo, minC, maxC);
    const returnScore = rend === null ? 0 : normalizza(rend, minR, maxR);
    const categoria = (f.categoria ?? '').toString().toUpperCase();
    const azionario = cfg.categoryPatterns.equityLike.some((p) => categoria.includes(p));
    const misto = cfg.categoryPatterns.mixedLike.some((p) => categoria.includes(p));
    const coerenza = azionario ? appetito : misto ? 0.5 : 1 - appetito;
    const scarto = (coerenza - 0.5) * 2 * cfg.weights.riskBoostMax;
    return cfg.weights.cost * costScore + cfg.weights.returns * returnScore + scarto;
  };

  return candidati
    .map((f) => ({ f, p: punteggio(f), c: costoDi(f) ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => b.p - a.p || a.c - b.c || a.f.id.localeCompare(b.f.id))
    .map((x) => x.f);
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
  const rischio = RISCHIO[risposte.rischio!];

  // soglia "tra i piu contenuti": primo quartile dei costi, per categoria, sull'orizzonte mostrato
  const soglieCosto = new Map<string, number | null>();
  for (const categoria of new Set(IDONEI_GENERALE.map((f) => f.categoria))) {
    const costi = SCHEDE.filter((s) => s.categoria === categoria && eProponibile(s) && s.tipo !== 'FPN')
      .map((s) => iscPerOrizzonte(s, anni).isc)
      .filter((v): v is number => v !== null);
    soglieCosto.set(categoria, quartileBasso(costi));
  }

  const consigliati = classifica(IDONEI_GENERALE, rischio, anni)
    .slice(0, massimo)
    .map((f) => schedaPerSlug(f.id))
    .filter((s): s is SchedaPubblica => Boolean(s))
    .map((s) => motiviPer(s, orizzonte, anni, soglieCosto));

  return {
    completo: true,
    orizzonteAnni: anni,
    consigliati,
    fondoDiCategoria: fondoDiCategoriaPer(risposte, rischio, anni),
  };
}

function fondoDiCategoriaPer(risposte: Risposte, rischio: RiskPreference, anni: number): FondoDiCategoria | null {
  if (risposte.situazione !== 'dipendente' || !risposte.contratto) return null;
  const contratto = contrattoPerId(risposte.contratto);
  if (!contratto) return null;

  const dellaCategoria = contratto.comparti
    .map((s) => PER_ID.get(s.slug))
    .filter((f): f is PensionFund => Boolean(f) && f!.chiusoNuoviAderenti !== true);
  // lo stesso punteggio del resto del sito, applicato ai soli comparti del fondo
  const ordinati = classifica(dellaCategoria, rischio, anni);
  const migliore = ordinati[0] ? schedaPerSlug(ordinati[0].id) ?? null : null;
  return { contratto, comparti: contratto.comparti, consigliato: migliore };
}

/** Elenco dei contratti tra cui scegliere nella prima domanda, in ordine alfabetico. */
export const ELENCO_CONTRATTI = CONTRATTI;

/** Soglie del punteggio, riesportate per i test: quali categorie corrispondono a quale orizzonte. */
export const categoriePerOrizzonte = (anni: number): readonly string[] =>
  (FUND_LOGIC_CONFIG.shortlist.horizonCategoryRules.find((r) => anni <= r.maxYearsInclusive) ??
    FUND_LOGIC_CONFIG.shortlist.horizonCategoryRules.at(-1)!).categories;
