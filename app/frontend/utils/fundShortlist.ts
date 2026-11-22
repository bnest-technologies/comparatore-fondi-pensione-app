import type { PensionFund, UserProfile } from '../types';
import { FUND_LOGIC_CONFIG } from '../config/fundLogicConfig';

type ScoreOptions = {
  maxResults?: number;
};

export type IscYears = 2 | 5 | 10 | 35;

const ISC_KEY: Record<IscYears, keyof PensionFund['isc']> = { 2: 'isc2a', 5: 'isc5a', 10: 'isc10a', 35: 'isc35a' };
const ISC_YEARS: readonly IscYears[] = [2, 5, 10, 35];

/** Orizzonte di costo (2, 5, 10 o 35 anni) piu vicino agli anni di versamento dell'utente. */
export function iscBucketForHorizon(years: number): IscYears {
  if (years <= 3.5) return 2;
  if (years <= 7.5) return 5;
  if (years <= 22.5) return 10;
  return 35;
}

/**
 * Costo (ISC) all'orizzonte dell'utente. Se manca quel dato si usa il piu vicino disponibile;
 * se non ce n'e nessuno, null: un dato assente non e mai un costo "basso".
 */
export function iscAtHorizon(fund: PensionFund, years: number): number | null {
  const wanted = iscBucketForHorizon(years);
  const byCloseness = [...ISC_YEARS].sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted) || a - b);
  for (const bucket of byCloseness) {
    const value = fund.isc?.[ISC_KEY[bucket]];
    if (value !== null && value !== undefined) return value;
  }
  return null;
}

/**
 * Il fondo e riservato a quel contratto? `categoriaContratto` e un testo unico che puo contenere
 * virgole ("Chimico-farmaceutico, vetro, lampade..."): si confronta il testo intero e, per chi
 * passa un solo settore, anche le singole voci.
 */
export function contractMatches(fund: PensionFund, contractualCategory: string): boolean {
  const own = (fund.categoriaContratto ?? '').trim();
  const wanted = contractualCategory.trim();
  if (!own || !wanted) return false;
  return own === wanted || own.split(',').map(c => c.trim()).includes(wanted);
}

const normalized = (v: number, min: number, max: number) => (max === min ? 0.5 : (v - min) / (max - min));

/**
 * Compute a shortlist of funds based on a user's profile.
 *
 * Strategy (simple, explainable):
 * - Funds closed to new members are never proposed.
 * - Keep the categories that fit the horizon (config: horizonCategoryRules).
 * - Score = cost weight * cost score + returns weight * 10y-return score + small adjustments for
 *   risk appetite, age, and contractual fund.
 * - Cost is the ISC at the user's own horizon (2, 5, 10 or 35 years), and cost and returns are
 *   normalized over the candidates only (0 = worst, 1 = best). A missing value scores 0: funds
 *   without data do not move ahead.
 *
 * Inputs/outputs (contract):
 * - inputs: funds array, profile (may have undefined fields)
 * - output: array of funds ordered by score (best first), limited to maxResults
 *
 * Before 2026-11-22 the normalization ran over all funds with 999 / -999 stand-ins for missing
 * values, which made cost and returns move the score by less than 1% (risk preference alone moved
 * it by 28%), and the cost was always the 35-year one. Contracts with commas never matched.
 */
export function computeShortlist(funds: PensionFund[], profile: UserProfile, options: ScoreOptions = {}) {
  const { maxResults = 5 } = options;

  if (!profile.horizonYears) return [];

  const horizon = profile.horizonYears;
  const { weights, horizonCategoryRules, riskPreferenceMap, categoryPatterns, ageBias } = FUND_LOGIC_CONFIG.shortlist;

  const categoryRule =
    horizonCategoryRules.find(rule => horizon <= rule.maxYearsInclusive) ??
    horizonCategoryRules[horizonCategoryRules.length - 1];
  const targetCategories = categoryRule.categories;

  const candidates = funds.filter(fund => {
    if (fund.chiusoNuoviAderenti === true) return false;

    const cat = (fund.categoria ?? '').toString().toUpperCase();
    if (!targetCategories.some(catTarget => cat.includes(catTarget))) return false;

    // FPN filtering logic:
    // 1. If user has NO FPN (hasFpn === false), exclude all FPN funds
    // 2. If user has FPN and selected a specific category, only include FPN funds of that category
    // 3. If user has FPN but no specific category selected, include all FPN funds
    const isFpn = (fund.type ?? '').toString().toUpperCase().trim() === 'FPN';
    if (isFpn && profile.hasFpn === false) return false;
    if (isFpn && profile.hasFpn === true && profile.contractualFpnCategory) {
      return contractMatches(fund, profile.contractualFpnCategory);
    }
    return true;
  });

  const costOf = (fund: PensionFund) => iscAtHorizon(fund, horizon);
  const costs = candidates.map(costOf).filter((v): v is number => v !== null);
  const returns10 = candidates.map(f => f.rendimenti.ultimi10Anni).filter((v): v is number => v !== null);
  const [minCost, maxCost] = [Math.min(...costs), Math.max(...costs)];
  const [minReturn, maxReturn] = [Math.min(...returns10), Math.max(...returns10)];

  const riskPref = profile.riskPreference ?? 'medium';
  const appetite = riskPreferenceMap[riskPref] ?? riskPreferenceMap.medium;

  const scored = candidates.map(fund => {
    const cost = costOf(fund);
    const ret10 = fund.rendimenti.ultimi10Anni;

    // normalized: higher is better for these components; missing data scores 0
    const costScore = cost === null ? 0 : 1 - normalized(cost, minCost, maxCost);
    const returnScore = ret10 === null ? 0 : normalized(ret10, minReturn, maxReturn);

    // Graded risk preference effect
    const categoryUpper = (fund.categoria ?? '').toString().toUpperCase();
    const equityLike = categoryPatterns.equityLike.some(pattern => categoryUpper.includes(pattern));
    const mixedLike = categoryPatterns.mixedLike.some(pattern => categoryUpper.includes(pattern));

    // risk alignment: equity-like is aligned when appetite is high; conservative categories when it is low
    let riskAlignment = 0.5; // neutral
    if (equityLike) riskAlignment = appetite; // 0..1
    else if (mixedLike) riskAlignment = 0.5;
    else riskAlignment = 1 - appetite;
    const riskBoost = (riskAlignment - 0.5) * 2 * weights.riskBoostMax; // centered at 0

    // ageRange influence: slightly penalize equity for over50, favor equity slightly for under35
    let ageBoost = 0;
    if (profile.ageRange === 'over50' && equityLike) ageBoost -= weights.ageConservatism;
    if (profile.ageRange === 'under35' && equityLike) {
      ageBoost += weights.ageConservatism * ageBias.under35BoostFactor;
    }

    // hasFpn influence: prefer funds of type 'FPN' when user has a contractual FPN
    const isFpn = (fund.type ?? '').toString().toUpperCase().trim() === 'FPN';
    const hasFpnBoost = profile.hasFpn === true && isFpn ? weights.hasFpnBoost : 0;

    // contract category preference: small boost if the fund is the one of the selected contract
    const contractualBoost =
      profile.contractualFpnCategory && contractMatches(fund, profile.contractualFpnCategory)
        ? weights.contractualCategoryBoost
        : 0;

    const score =
      weights.cost * costScore + weights.returns * returnScore + riskBoost + ageBoost + hasFpnBoost + contractualBoost;

    return { fund, score, cost: cost ?? Number.POSITIVE_INFINITY };
  });

  // deterministic: score, then lower cost, then id
  scored.sort((a, b) => b.score - a.score || a.cost - b.cost || a.fund.id.localeCompare(b.fund.id));

  return scored.slice(0, maxResults).map(s => s.fund);
}

export default computeShortlist;
