/**
 * Test del motore del percorso guidato.
 * Eseguire: npx tsx pubblico/percorso/motore.test.ts
 */
import { SCHEDE, eProponibile } from '../dati/schedaPubblica';
import { CONTRATTI, creaIdContratto } from '../dati/fondiDiCategoria';
import { DOMANDE, ORIZZONTE_ANNI, TESTI_GRUPPO, eCompleto, type Orizzonte, type Rischio, type Risposte, type Situazione } from './domande';
import { ELENCO_CONTRATTI, annoIsc, categoriePerOrizzonte, consiglia, iscPerOrizzonte } from './motore';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}

const ORIZZONTI: Orizzonte[] = ['breve', 'medio', 'lungo'];
const RISCHI: Rischio[] = ['basso', 'medio', 'alto'];
const SITUAZIONI: Situazione[] = ['autonomo', 'primo-impiego', 'dipendente', 'altro'];
const R = (situazione: Situazione, orizzonte: Orizzonte, rischio: Rischio, contratto?: string): Risposte =>
  ({ situazione, orizzonte, rischio, ...(contratto ? { contratto } : {}) });

console.log('== risposte incomplete ==');
const incompleto = consiglia({ situazione: 'altro', orizzonte: 'medio' });
check('senza la terza risposta il percorso non e completo', !incompleto.completo && incompleto.consigliati.length === 0);
check('eCompleto non richiede il contratto', eCompleto(R('dipendente', 'medio', 'basso')));
check('nessuna risposta: nessun risultato', !consiglia({}).completo);

console.log('== per ogni combinazione di risposte (36) ==');
const combinazioni = SITUAZIONI.flatMap((s) => ORIZZONTI.flatMap((o) => RISCHI.map((r) => R(s, o, r))));
let tutteConRisultati = true, nessunChiuso = true, nessunNegoziale = true, categorieCoerenti = true, senzaDoppioni = true;
const comparsi = new Set<string>();
for (const r of combinazioni) {
  const esito = consiglia(r);
  const anni = ORIZZONTE_ANNI[r.orizzonte!];
  if (esito.consigliati.length < 3) tutteConRisultati = false;
  const slug = esito.consigliati.map((c) => c.scheda.slug);
  if (new Set(slug).size !== slug.length) senzaDoppioni = false;
  for (const c of esito.consigliati) {
    comparsi.add(c.scheda.slug);
    if (c.scheda.chiusoNuoviAderenti) nessunChiuso = false;
    if (c.scheda.tipo === 'FPN') nessunNegoziale = false;
    if (!categoriePerOrizzonte(anni).some((t) => c.scheda.categoria.toUpperCase().includes(t))) categorieCoerenti = false;
  }
}
check('almeno 3 risultati per ogni combinazione', tutteConRisultati);
check('MAI un comparto chiuso ai nuovi aderenti', nessunChiuso);
check('nessun fondo negoziale nell\'elenco generale', nessunNegoziale);
check('le categorie corrispondono all\'orizzonte scelto', categorieCoerenti);
check('nessun comparto ripetuto in uno stesso elenco', senzaDoppioni);
check('le combinazioni producono risultati diversi (almeno 10 comparti distinti)', comparsi.size >= 10, String(comparsi.size));

console.log('== comportamento ragionevole ==');
const quotaAzionaria = (r: Risposte) => {
  const c = consiglia(r, { massimo: 5 }).consigliati;
  return c.filter((x) => x.scheda.categoria === 'AZN').length;
};
check('a lungo termine, chi accetta oscillazioni forti vede almeno tanta azione quanta chi le evita',
  quotaAzionaria(R('altro', 'lungo', 'alto')) >= quotaAzionaria(R('altro', 'lungo', 'basso')));
const breve = consiglia(R('altro', 'breve', 'basso')).consigliati;
check('orizzonte breve: solo comparti garantiti o obbligazionari',
  breve.every((c) => ['GAR', 'OBB', 'OBB MISTO', 'OBB PURO'].includes(c.scheda.categoria)));
const uguali = JSON.stringify(consiglia(R('altro', 'medio', 'medio'))) === JSON.stringify(consiglia(R('altro', 'medio', 'medio')));
check('stesse risposte, stesso risultato', uguali);

console.log('== fondo di categoria ==');
check('ci sono contratti tra cui scegliere', ELENCO_CONTRATTI.length >= 30, String(ELENCO_CONTRATTI.length));
check('gli id dei contratti sono tutti diversi', new Set(CONTRATTI.map((c) => c.id)).size === CONTRATTI.length);
check('creaIdContratto e stabile', CONTRATTI.every((c) => c.id === creaIdContratto(c.etichetta)));
let categoriaOk = true, conMigliore = 0;
for (const contratto of CONTRATTI) {
  for (const o of ORIZZONTI) {
    const esito = consiglia(R('dipendente', o, 'medio', contratto.id));
    const f = esito.fondoDiCategoria;
    if (!f || f.contratto.id !== contratto.id) { categoriaOk = false; continue; }
    if (!f.comparti.every((s) => s.tipo === 'FPN' && s.contrattoRiferimento === contratto.etichetta)) categoriaOk = false;
    if (f.consigliato) {
      conMigliore++;
      if (f.consigliato.chiusoNuoviAderenti || !f.comparti.includes(f.consigliato)) categoriaOk = false;
    }
  }
}
check('ogni contratto restituisce il proprio fondo e solo i suoi comparti', categoriaOk);
check('per la maggior parte dei casi c\'e anche il comparto piu adatto', conMigliore >= CONTRATTI.length * 3 * 0.6, String(conMigliore));
check('un autonomo non vede il fondo di categoria, anche se un contratto e rimasto nella risposta',
  consiglia(R('autonomo', 'medio', 'medio', CONTRATTI[0].id)).fondoDiCategoria === null);
check('chi e al primo impiego puo vedere il fondo di categoria del proprio contratto',
  consiglia(R('primo-impiego', 'lungo', 'medio', CONTRATTI[0].id)).fondoDiCategoria?.contratto.id === CONTRATTI[0].id);
check('chi risponde "altro" non vede il fondo di categoria', consiglia(R('altro', 'medio', 'medio', CONTRATTI[0].id)).fondoDiCategoria === null);
check('un dipendente che salta la domanda non vede il fondo di categoria',
  consiglia(R('dipendente', 'medio', 'medio')).fondoDiCategoria === null);
check('contratto sconosciuto: nessun fondo di categoria e nessun errore',
  consiglia(R('dipendente', 'medio', 'medio', 'inesistente')).fondoDiCategoria === null);
const cometa = CONTRATTI.find((c) => c.fondo.toUpperCase().includes('COMETA'));
check('esempio: il contratto metalmeccanico porta a Cometa', Boolean(cometa) &&
  consiglia(R('dipendente', 'medio', 'medio', cometa!.id)).fondoDiCategoria?.contratto.fondo.toUpperCase().includes('COMETA') === true);

console.log('== costi all\'orizzonte giusto ==');
check('1 anno -> costo a 2 anni', annoIsc(1) === 2);
check('3,5 anni -> 2; 4 anni -> 5', annoIsc(3.5) === 2 && annoIsc(4) === 5);
check('7 anni -> 5; 8 anni -> 10', annoIsc(7) === 5 && annoIsc(8) === 10);
check('15 anni -> 10; 22,5 -> 10; 23 -> 35', annoIsc(15) === 10 && annoIsc(22.5) === 10 && annoIsc(23) === 35);
check('28 anni -> 35', annoIsc(28) === 35);
const base = SCHEDE.find((s) => s.isc.a2 !== null && s.isc.a5 !== null && s.isc.a10 !== null && s.isc.a35 !== null)!;
check('a 15 anni usa il costo a 10', iscPerOrizzonte(base, 15).iscAnni === 10 && iscPerOrizzonte(base, 15).isc === base.isc.a10);
const senza10 = { ...base, isc: { ...base.isc, a10: null } };
check('se manca il dato a 10 anni usa il piu vicino disponibile', [5, 35].includes(iscPerOrizzonte(senza10, 15).iscAnni as number));
const senzaIsc = { ...base, isc: { a2: null, a5: null, a10: null, a35: null } };
check('senza alcun dato sui costi restituisce null, non un numero inventato',
  iscPerOrizzonte(senzaIsc, 15).isc === null && iscPerOrizzonte(senzaIsc, 15).iscAnni === null);

console.log('== il costo conta davvero (difetto del punteggio dei consulenti, qui corretto) ==');
const quantile = (v: number[], q: number) => { const o = [...v].sort((a, b) => a - b); return o[Math.floor((o.length - 1) * q)]; };
let costoOk = true, conDatiOk = true; const dettagli: string[] = [];
for (const r of combinazioni) {
  const anni = ORIZZONTE_ANNI[r.orizzonte!];
  const candidati = SCHEDE.filter((s) => eProponibile(s) && s.tipo !== 'FPN' && categoriePerOrizzonte(anni).some((c) => s.categoria.toUpperCase().includes(c)))
    .map((s) => iscPerOrizzonte(s, anni).isc).filter((v): v is number => v !== null);
  const top = consiglia(r).consigliati;
  const mediaTop = top.reduce((a, c) => a + (c.isc ?? 99), 0) / top.length;
  if (mediaTop > quantile(candidati, 0.5)) { costoOk = false; dettagli.push(`${r.orizzonte}/${r.rischio}: media ${mediaTop.toFixed(2)} > mediana ${quantile(candidati, 0.5).toFixed(2)}`); }
  if (top.some((c) => c.isc === null)) conDatiOk = false;
}
check('in ogni combinazione il costo medio dei proposti e sotto la mediana dei candidati', costoOk, dettagli.slice(0, 3).join(' | '));
check('un comparto senza dati sui costi non viene mai proposto', conDatiOk);
const prudenteBreve = consiglia(R('altro', 'breve', 'basso')).consigliati;
check('7 anni, prudente: nessun proposto costa 2% o piu', prudenteBreve.every((c) => (c.isc ?? 99) < 2),
  prudenteBreve.map((c) => c.isc).join(', '));

console.log('== testi per gruppo di destinatari ==');
check('ogni gruppo ha titolo e introduzione', SITUAZIONI.every((g) => TESTI_GRUPPO[g].titolo.length > 10 && TESTI_GRUPPO[g].introduzione.length > 30));
check('i testi descrivono, non raccomandano', SITUAZIONI.every((g) => !/consigli|raccomand|dovresti|devi |suggeri/i.test(TESTI_GRUPPO[g].introduzione)));
check('gli autonomi sono il primo gruppo proposto', DOMANDE.situazione.opzioni[0].valore === 'autonomo' && DOMANDE.situazione.opzioni[1].valore === 'primo-impiego');
check('una opzione per ogni gruppo', DOMANDE.situazione.opzioni.length === SITUAZIONI.length);

console.log('== spiegazioni ==');
const tutteLeFrasi = combinazioni.flatMap((r) => consiglia(r).consigliati.flatMap((c) => c.motivi));
check('ogni risultato ha almeno una motivazione', combinazioni.every((r) => consiglia(r).consigliati.every((c) => c.motivi.length >= 1)));
check('nessuna motivazione mostra null, undefined o NaN', tutteLeFrasi.every((f) => !/null|undefined|NaN/.test(f)));
check('le motivazioni informano, non raccomandano (il parere sul confine con la consulenza e del cliente)',
  tutteLeFrasi.every((f) => !/consigli|raccomand|dovresti|devi |suggeri/i.test(f)));

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
