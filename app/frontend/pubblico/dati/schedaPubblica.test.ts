/**
 * Test delle schede pubbliche: uno per ciascuno dei 489 comparti del contratto.
 * Eseguire: npx tsx pubblico/dati/schedaPubblica.test.ts
 */
import { pensionFundsData } from '../../data/funds';
import { SCHEDE, eProponibile, schedaPerSlug } from './schedaPubblica';
import { NON_DISPONIBILE, percentuale, testoOnd } from './formati';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}

console.log('== una scheda per comparto ==');
check('489 schede, come da contratto', SCHEDE.length === 489, String(SCHEDE.length));
check('una scheda per ogni comparto del dataset', SCHEDE.length === pensionFundsData.length);
const slug = SCHEDE.map((s) => s.slug);
check('slug tutti diversi', new Set(slug).size === slug.length);
check('slug adatti a un indirizzo web', slug.every((s) => /^[a-z0-9-]+$/.test(s)),
  slug.filter((s) => !/^[a-z0-9-]+$/.test(s)).slice(0, 3).join(', '));
check('ogni slug ritrova la sua scheda', SCHEDE.every((s) => schedaPerSlug(s.slug) === s));
check('slug inesistente: nessuna scheda', schedaPerSlug('non-esiste') === undefined);

console.log('== campi che non devono mai mancare ==');
check('fondo, comparto e tipo sempre presenti',
  SCHEDE.every((s) => s.fondo.trim() && s.comparto.trim() && s.tipoEtichetta.trim()));
check('categoria con etichetta in italiano, non il codice (GAR, OBB...)',
  SCHEDE.every((s) => s.categoriaEtichetta.trim() !== '' && s.categoriaEtichetta !== s.categoria));
check('numero di albo valido', SCHEDE.every((s) => Number.isFinite(s.nAlbo) && s.nAlbo > 0));

console.log('== chiusi ai nuovi aderenti ==');
const chiusiOrigine = pensionFundsData.filter((f) => f.chiusoNuoviAderenti).length;
const chiusi = SCHEDE.filter((s) => s.chiusoNuoviAderenti);
check('stesso numero di chiusi del dataset', chiusi.length === chiusiOrigine, `${chiusi.length} vs ${chiusiOrigine}`);
check('ci sono comparti chiusi (altrimenti il controllo non prova nulla)', chiusi.length > 0);
check('nessun chiuso e proponibile', chiusi.every((s) => !eProponibile(s)));
check('tutti gli altri sono proponibili', SCHEDE.filter((s) => !s.chiusoNuoviAderenti).every(eProponibile));
check('le schede dei chiusi esistono comunque (il contratto vuole tutti i 489)', chiusi.every((s) => schedaPerSlug(s.slug)));

console.log('== fondi di categoria ==');
const fpn = SCHEDE.filter((s) => s.tipo === 'FPN');
const contratti = new Set(fpn.map((s) => s.contrattoRiferimento).filter(Boolean));
check('i fondi negoziali hanno un contratto di riferimento', contratti.size >= 30, `${contratti.size} contratti`);
check('solo i fondi negoziali hanno un contratto', SCHEDE.filter((s) => s.tipo !== 'FPN').every((s) => s.contrattoRiferimento === null));
const senzaContratto = fpn.filter((s) => !s.contrattoRiferimento);
console.log(`  nota: ${senzaContratto.length} comparti negoziali senza contratto di riferimento nei dati: ` +
  [...new Set(senzaContratto.map((s) => s.fondo))].join('; ') + ' (da completare con l\'elenco del cliente)');
check('i comparti negoziali senza contratto sono pochi e noti', senzaContratto.length <= 3 &&
  senzaContratto.every((s) => s.fondo.startsWith('FONDOSANITA')), senzaContratto.map((s) => s.fondo).join(', '));

console.log('== plausibilita dei numeri (intercetta errori di lettura, es. 100 volte troppo) ==');
const isc = SCHEDE.flatMap((s) => Object.values(s.isc)).filter((v): v is number => v !== null);
const rend = SCHEDE.flatMap((s) => Object.values(s.rendimenti)).filter((v): v is number => v !== null);
check('costi tra 0 e 10 punti percentuali', isc.every((v) => v >= 0 && v <= 10), `max ${Math.max(...isc)}`);
check('rendimenti tra -60 e +60 punti percentuali', rend.every((v) => v >= -60 && v <= 60), `min ${Math.min(...rend)} max ${Math.max(...rend)}`);
check('tutti i costi sono in ordine sensato: a 35 anni non superano a 2 anni piu del dovuto',
  SCHEDE.every((s) => s.isc.a2 === null || s.isc.a35 === null || s.isc.a35 <= s.isc.a2 + 0.001));

console.log('== voto a stelle (non la classe A-E) ==');
const conVoto = SCHEDE.filter((s) => s.voto.punteggio !== null);
const senzaVoto = SCHEDE.filter((s) => s.voto.punteggio === null);
check('la maggior parte dei comparti ha un voto', conVoto.length > 400, String(conVoto.length));
// il punteggio e un rendimento meno i costi: puo essere negativo. Come nel comparatore dei consulenti,
// si mostra limitato a 0-10 (votoTesto) e le stelle partono dal valore limitato.
check('punteggio numerico valido, nella scala per il pubblico (2-10)', conVoto.every((s) => Number.isFinite(s.voto.punteggio) && s.voto.punteggio! >= 2 && s.voto.punteggio! <= 10));
check('stelle a mezzi punti tra 0 e 5', conVoto.every((s) => s.voto.stelle !== null && s.voto.stelle >= 0 && s.voto.stelle <= 5 && (s.voto.stelle * 2) % 1 === 0));
const limita = (v: number) => Math.max(0, Math.min(10, v));
check('ogni punto di punteggio (limitato a 0-10) vale mezza stella', conVoto.every((s) => s.voto.stelle === Math.round(limita(s.voto.punteggio!)) / 2));
check('chi non ha il voto ha anche il motivo', senzaVoto.length > 0 && senzaVoto.every((s) => s.voto.stelle === null && Boolean(s.voto.motivoAssenza)));
check('chi ha il voto non ha motivo di assenza', conVoto.every((s) => s.voto.motivoAssenza === null));
check('la scheda pubblica non espone la classe A-E', SCHEDE.every((s) => !('ratingClasse' in s)));
const dataset = new Map(pensionFundsData.map((f) => [f.id, f]));
check('il voto grezzo e quello del comparatore dei consulenti', SCHEDE.every((s) => s.voto.punteggioGrezzo === (dataset.get(s.slug)!.rating.ratingScore ?? null)));

console.log('== nessun valore grezzo mostrato al pubblico ==');
const brutti = /null|undefined|NaN/;
const campiMostrati = SCHEDE.flatMap((s) => [
  ...Object.values(s.isc).map((v) => percentuale(v)),
  ...Object.values(s.rendimenti).map((v) => percentuale(v)),
  ...Object.values(s.costiDettaglio).map((v) => testoOnd(v)),
  testoOnd(s.composizione.azionario), testoOnd(s.composizione.obbligazionario),
]);
check('nessuna cella mostra null, undefined o NaN', campiMostrati.every((t) => !brutti.test(t)));
check('i dati assenti diventano "Non disponibile"', campiMostrati.includes(NON_DISPONIBILE));
const senzaIsc = SCHEDE.filter((s) => Object.values(s.isc).every((v) => v === null)).length;
console.log(`  nota: ${senzaIsc} comparti senza alcun dato sui costi (ISC): la scheda lo dice, non li nasconde`);

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
