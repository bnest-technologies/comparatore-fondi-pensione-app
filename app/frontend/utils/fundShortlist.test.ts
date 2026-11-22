/**
 * Test della classifica dei fondi (comparatore dei consulenti e sito pubblico).
 * Eseguire: npx tsx utils/fundShortlist.test.ts
 */
import { pensionFundsData } from '../data/funds';
import computeShortlist, { contractMatches, iscAtHorizon, iscBucketForHorizon } from './fundShortlist';
import { FUND_LOGIC_CONFIG } from '../config/fundLogicConfig';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}
const f = pensionFundsData;
const mediana = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor((v.length - 1) / 2)];

console.log('== comparti chiusi ai nuovi aderenti ==');
let chiusiMai = true;
for (const horizonYears of [5, 15, 30]) for (const riskPreference of ['low', 'medium', 'high'] as const)
  for (const hasFpn of [true, false, undefined])
    if (computeShortlist(f, { horizonYears, riskPreference, hasFpn }, { maxResults: 100 }).some(x => x.chiusoNuoviAderenti)) chiusiMai = false;
check('non compaiono mai, con nessun profilo', chiusiMai);
check('ci sono comparti chiusi nei dati (altrimenti il controllo non prova nulla)', f.some(x => x.chiusoNuoviAderenti));

console.log('== costo e rendimento contano davvero ==');
// con rischio 'medio' nessuna categoria riceve il bonus di coerenza: si misura solo l'effetto del costo
const prudente = computeShortlist(f, { horizonYears: 10, riskPreference: 'medium', hasFpn: false }, { maxResults: 5 });
const candidatiCosti = f.filter(x => !x.chiusoNuoviAderenti && x.type !== 'FPN' && ['GAR', 'OBB'].some(c => x.categoria.includes(c)))
  .map(x => iscAtHorizon(x, 10)).filter((v): v is number => v !== null);
const mediaTop = prudente.reduce((a, x) => a + (iscAtHorizon(x, 10) ?? 99), 0) / prudente.length;
check('a 10 anni (rischio medio) i proposti costano meno della mediana dei candidati', mediaTop < mediana(candidatiCosti), `${mediaTop.toFixed(2)} vs ${mediana(candidatiCosti).toFixed(2)}`);
const trent = computeShortlist(f, { horizonYears: 30, riskPreference: 'high', hasFpn: false }, { maxResults: 5 });
const r10 = f.filter(x => !x.chiusoNuoviAderenti && x.type !== 'FPN' && x.categoria === 'AZN').map(x => x.rendimenti.ultimi10Anni).filter((v): v is number => v !== null);
const mediaR = trent.reduce((a, x) => a + (x.rendimenti.ultimi10Anni ?? -99), 0) / trent.length;
check('a 30 anni, rischio alto: i proposti rendono piu della mediana degli azionari', mediaR > mediana(r10), `${mediaR.toFixed(2)} vs ${mediana(r10).toFixed(2)}`);
check('nessun proposto ha il costo mancante', [...prudente, ...trent].every(x => iscAtHorizon(x, 10) !== null || iscAtHorizon(x, 30) !== null));
const senzaDati = f.filter(x => iscAtHorizon(x, 30) === null && !x.chiusoNuoviAderenti);
check('chi non ha alcun dato sui costi non e mai tra i primi dieci',
  computeShortlist(f, { horizonYears: 30, riskPreference: 'high', hasFpn: false }, { maxResults: 10 }).every(x => !senzaDati.includes(x)));

console.log('== il costo e quello dell\'orizzonte ==');
check('2 anni -> 2; 3,5 -> 2; 4 -> 5', iscBucketForHorizon(2) === 2 && iscBucketForHorizon(3.5) === 2 && iscBucketForHorizon(4) === 5);
check('7 -> 5; 8 -> 10; 22,5 -> 10; 23 -> 35', iscBucketForHorizon(7) === 5 && iscBucketForHorizon(8) === 10 && iscBucketForHorizon(22.5) === 10 && iscBucketForHorizon(23) === 35);
const base = f.find(x => x.isc.isc2a !== null && x.isc.isc5a !== null && x.isc.isc10a !== null && x.isc.isc35a !== null)!;
check('a 7 anni usa il costo a 5', iscAtHorizon(base, 7) === base.isc.isc5a);
check('senza il dato a 10 anni usa il piu vicino', [base.isc.isc5a, base.isc.isc35a].includes(iscAtHorizon({ ...base, isc: { ...base.isc, isc10a: null } }, 15)));
check('senza alcun costo: null', iscAtHorizon({ ...base, isc: { isc2a: null, isc5a: null, isc10a: null, isc35a: null } }, 15) === null);

console.log('== fondi di categoria (contratti con virgole) ==');
const contratti = [...new Set(f.filter(x => x.type === 'FPN' && x.categoriaContratto).map(x => x.categoriaContratto!.trim()))];
check('32 contratti nei dati', contratti.length === 32, String(contratti.length));
let contrattiOk = 0; const mancanti: string[] = [];
for (const contratto of contratti) {
  // il comparto adatto dipende dall'orizzonte: basta che almeno uno dei tre dia il fondo del contratto
  const trovato = [5, 15, 30].some(h =>
    computeShortlist(f, { horizonYears: h, riskPreference: 'medium', hasFpn: true, contractualFpnCategory: contratto }, { maxResults: 50 })
      .some(x => x.type === 'FPN' && contractMatches(x, contratto)));
  if (trovato) contrattiOk++; else mancanti.push(contratto.slice(0, 50));
}
check('con ogni contratto, anche con virgole, compare il suo fondo negoziale', contrattiOk === contratti.length, mancanti.join(' | '));
const conVirgola = contratti.filter(c => c.includes(','));
check('ci sono contratti con virgole nei dati (il caso che prima falliva)', conVirgola.length >= 10, String(conVirgola.length));
const fon = f.find(x => x.type === 'FPN' && x.categoriaContratto?.includes(','))!;
check('contractMatches: testo intero', contractMatches(fon, fon.categoriaContratto!));
check('contractMatches: singola voce del settore', contractMatches(fon, fon.categoriaContratto!.split(',')[0].trim()));
check('contractMatches: altro contratto no', !contractMatches(fon, 'Agricoltura'));
check('contractMatches: testo vuoto no', !contractMatches(fon, '   '));
const altri = computeShortlist(f, { horizonYears: 15, hasFpn: true, contractualFpnCategory: fon.categoriaContratto! }, { maxResults: 100 })
  .filter(x => x.type === 'FPN');
check('con un contratto scelto non compaiono fondi negoziali di altri settori', altri.every(x => contractMatches(x, fon.categoriaContratto!)));
check('hasFpn=false esclude ogni fondo negoziale',
  computeShortlist(f, { horizonYears: 15, hasFpn: false }, { maxResults: 100 }).every(x => x.type !== 'FPN'));

console.log('== comportamento generale ==');
check('senza orizzonte non propone nulla', computeShortlist(f, { riskPreference: 'low' }).length === 0);
const una = JSON.stringify(computeShortlist(f, { horizonYears: 15, riskPreference: 'medium' }, { maxResults: 10 }).map(x => x.id));
const due = JSON.stringify(computeShortlist(f, { horizonYears: 15, riskPreference: 'medium' }, { maxResults: 10 }).map(x => x.id));
check('stesso profilo, stesso risultato', una === due);
check('rispetta maxResults', computeShortlist(f, { horizonYears: 15 }, { maxResults: 3 }).length === 3);
const categorieOrizzonte = FUND_LOGIC_CONFIG.shortlist.horizonCategoryRules.find(r => 7 <= r.maxYearsInclusive)!.categories;
check('le categorie rispettano l\'orizzonte', computeShortlist(f, { horizonYears: 7 }, { maxResults: 30 })
  .every(x => categorieOrizzonte.some(c => x.categoria.toUpperCase().includes(c))));
check('a parita di orizzonte, chi accetta piu rischio vede almeno tanta azione quanta ne vede chi lo evita',
  computeShortlist(f, { horizonYears: 30, riskPreference: 'high', hasFpn: false }, { maxResults: 5 }).filter(x => x.categoria === 'AZN').length >=
  computeShortlist(f, { horizonYears: 30, riskPreference: 'low', hasFpn: false }, { maxResults: 5 }).filter(x => x.categoria === 'AZN').length);

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
