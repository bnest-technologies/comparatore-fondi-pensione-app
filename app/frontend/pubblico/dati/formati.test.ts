/**
 * Test della formattazione per il pubblico.
 * Eseguire: npx tsx pubblico/dati/formati.test.ts
 */
import { NON_DISPONIBILE, euro, percentuale, testoOnd } from './formati';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}
// Intl usa uno spazio non separabile prima di "€": si confronta senza badare al tipo di spazio.
const norm = (s: string) => s.replace(/\s/g, ' ');

console.log('== percentuali ==');
check('virgola decimale italiana', percentuale(1.2345) === '1,23%', percentuale(1.2345));
check('zero e un valore valido', percentuale(0) === '0,00%', percentuale(0));
check('valore negativo', percentuale(-3.5) === '-3,50%', percentuale(-3.5));
check('null -> non disponibile', percentuale(null) === NON_DISPONIBILE);
check('undefined -> non disponibile', percentuale(undefined) === NON_DISPONIBILE);
check('NaN -> non disponibile', percentuale(Number.NaN) === NON_DISPONIBILE);
check('un solo decimale', percentuale(4.56, 1) === '4,6%', percentuale(4.56, 1));

console.log('== euro ==');
check('separatore delle migliaia', norm(euro(125000)) === '125.000 €', euro(125000));
check('euro null -> non disponibile', euro(null) === NON_DISPONIBILE);

console.log('== testo ==');
check('spazi in eccesso tolti', testoOnd('  non   previste ') === 'non previste');
check('vuoto -> non disponibile', testoOnd('   ') === NON_DISPONIBILE);
check('null -> non disponibile', testoOnd(null) === NON_DISPONIBILE);

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
