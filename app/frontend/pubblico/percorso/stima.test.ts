/**
 * Test della stima del capitale in euro di oggi.
 * Eseguire: npx tsx pubblico/percorso/stima.test.ts
 */
import { SCHEDE } from '../dati/schedaPubblica';
import { IPOTESI_STIMA, rendimentoPerStima, stimaCapitale, stimaPerScheda, type InputStima } from './stima';
import { calcolaSimulazione } from '../../utils/simulatorCalc';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}
const vicino = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;
const base: InputStima = { anni: 25, contributoMensile: 150, ral: 30000, versaTfr: false, contributoDatorePerc: 0, rendimentoNominale: 4 };

console.log('== coerenza con il simulatore dei consulenti ==');
const mio = stimaCapitale(base);
const loro = calcolaSimulazione({ montanteIniziale: 0, contributoAnnuo: 1800, orizzonteAnni: 25, ral: 30000, annoPrimaAdesione: new Date().getFullYear(), tassoRendimento: 4, crescitaSalario: 0.5 });
check('senza TFR ne datore il capitale netto e quello del simulatore', vicino(mio.capitaleNetto, loro.montanteNetto, 0.5), `${mio.capitaleNetto.toFixed(2)} vs ${loro.montanteNetto.toFixed(2)}`);
check('il totale versato e lo stesso', vicino(mio.versatoTotale, loro.totaleVersato, 0.5));
check('il risparmio fiscale e lo stesso', vicino(mio.risparmioFiscaleTotale, loro.risparmioFiscaleTotale, 0.5));

console.log('== comportamento ==');
check('piu versi, piu accumuli', stimaCapitale({ ...base, contributoMensile: 300 }).capitaleNetto > mio.capitaleNetto);
check('piu anni, piu capitale', stimaCapitale({ ...base, anni: 35 }).capitaleNetto > mio.capitaleNetto);
check('piu rendimento, piu capitale', stimaCapitale({ ...base, rendimentoNominale: 6 }).capitaleNetto > mio.capitaleNetto);
check('con rendimento al di sotto dell\'inflazione il capitale reale e inferiore al versato',
  stimaCapitale({ ...base, rendimentoNominale: 0 }).capitaleNetto < stimaCapitale({ ...base, rendimentoNominale: 0 }).versatoTotale);
const conTfr = stimaCapitale({ ...base, versaTfr: true });
check('il TFR si aggiunge ai versamenti', conTfr.tfrAnnuo > 1500 && conTfr.versatoTotale > mio.versatoTotale);
check('con il TFR il capitale e maggiore', conTfr.capitaleNetto > mio.capitaleNetto);
check('il TFR non e deducibile: il risparmio fiscale non cambia', vicino(conTfr.risparmioFiscaleTotale, mio.risparmioFiscaleTotale, 0.01));
check('con il TFR c\'e il confronto con il TFR lasciato in azienda', conTfr.capitaleSoloTfrInAzienda !== null && conTfr.capitaleSoloTfrInAzienda > 0);
check('senza TFR il confronto non c\'e', mio.capitaleSoloTfrInAzienda === null);
const conDatore = stimaCapitale({ ...base, contributoDatorePerc: 1 });
check('il contributo del datore aumenta il capitale', conDatore.capitaleNetto > mio.capitaleNetto);
check('il contributo del datore e deducibile, quindi cresce anche il risparmio fiscale', conDatore.risparmioFiscaleTotale > mio.risparmioFiscaleTotale);

console.log('== valori limite ==');
const zero = stimaCapitale({ ...base, contributoMensile: 0 });
check('senza versamenti il capitale e zero', vicino(zero.capitaleNetto, 0) && vicino(zero.versatoTotale, 0));
check('valori non numerici non producono NaN', Object.values(stimaCapitale({ ...base, contributoMensile: Number.NaN, ral: Number.NaN, contributoDatorePerc: Number.NaN })).every((v) => v === null || Number.isFinite(v)));
check('valori negativi trattati come zero', vicino(stimaCapitale({ ...base, contributoMensile: -100 }).capitaleNetto, 0));
check('anni a zero diventano almeno uno', Number.isFinite(stimaCapitale({ ...base, anni: 0 }).capitaleNetto));
check('il tetto di deducibilita (5.300 euro) limita il risparmio fiscale',
  stimaCapitale({ ...base, contributoMensile: 2000 }).risparmioFiscaleTotale < stimaCapitale({ ...base, contributoMensile: 1000 }).risparmioFiscaleTotale * 2);

console.log('== sui comparti veri ==');
const campione = SCHEDE.filter((s) => !s.chiusoNuoviAderenti).slice(0, 80);
const stime = campione.map((s) => stimaPerScheda(s, { anni: 25, contributoMensile: 150, ral: 30000, versaTfr: false, contributoDatorePerc: 0 }));
check('ogni comparto con rendimenti ha una stima finita',
  campione.every((s, i) => (rendimentoPerStima(s) === null) === (stime[i] === null) && (stime[i] === null || Number.isFinite(stime[i]!.capitaleNetto))));
check('il rendimento usato e dichiarato (quanti anni)', stime.filter(Boolean).every((s) => [1, 3, 5, 10, 20].includes(s!.rendimentoUsato.anni)));
const senzaRend = { ...SCHEDE[0], rendimenti: { a1: null, a3: null, a5: null, a10: null, a20: null } };
check('senza alcun rendimento storico non si inventa una stima', stimaPerScheda(senzaRend, base) === null);
check('si preferisce il rendimento a 10 anni',
  rendimentoPerStima({ ...SCHEDE[0], rendimenti: { a1: 1, a3: 2, a5: 3, a10: 4, a20: 5 } })?.anni === 10);
check('senza 10 anni si usa quello a 20', rendimentoPerStima({ ...SCHEDE[0], rendimenti: { a1: 1, a3: 2, a5: 3, a10: null, a20: 5 } })?.anni === 20);

console.log('== le ipotesi dichiarate ==');
check('ci sono ipotesi da mostrare e parlano di euro di oggi, rendimento non garantito e rendita',
  IPOTESI_STIMA.length >= 4 && /euro di oggi/.test(IPOTESI_STIMA[0]) && IPOTESI_STIMA.some((t) => /non è garantito/.test(t)) && IPOTESI_STIMA.some((t) => /rendita/.test(t)));

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
