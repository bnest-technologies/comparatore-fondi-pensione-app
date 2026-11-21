/**
 * Test della corrispondenza tra indirizzi e pagine.
 * Eseguire: npx tsx pubblico/percorsi.test.ts
 */
import { abbina, trovaRotta } from './percorsi';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}
const uguali = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.log('== indirizzi fissi ==');
check('la radice corrisponde alla radice', uguali(abbina('/', '/'), {}));
check('percorso fisso', uguali(abbina('/percorso', '/percorso'), {}));
check('la barra finale non conta', uguali(abbina('/percorso', '/percorso/'), {}));
check('percorso diverso non corrisponde', abbina('/percorso', '/fondi') === null);
check('piu segmenti del modello non corrispondono', abbina('/fondi', '/fondi/altro') === null);
check('meno segmenti del modello non corrispondono', abbina('/fondo/:slug', '/fondo') === null);

console.log('== parametri ==');
check('estrae lo slug', uguali(abbina('/fondo/:slug', '/fondo/fpn-1-crescita'), { slug: 'fpn-1-crescita' }));
check('decodifica i caratteri speciali', uguali(abbina('/fondo/:slug', '/fondo/a%20b'), { slug: 'a b' }));
check('codifica malformata: nessuna corrispondenza', abbina('/fondo/:slug', '/fondo/%E0%A4%A') === null);
check('parametro vuoto non corrisponde', abbina('/fondo/:slug', '/fondo/') === null);

console.log('== scelta della rotta ==');
const rotte = [
  { modello: '/', nome: 'home' },
  { modello: '/fondi', nome: 'elenco' },
  { modello: '/fondo/:slug', nome: 'scheda' },
] as const;
check('trova la scheda e il suo parametro', (() => {
  const r = trovaRotta(rotte, '/fondo/pip-5006-alleata-garantita');
  return r?.rotta.nome === 'scheda' && r.parametri.slug === 'pip-5006-alleata-garantita';
})());
check('trova la radice', trovaRotta(rotte, '/')?.rotta.nome === 'home');
check('indirizzo sconosciuto: nessuna rotta', trovaRotta(rotte, '/non-esiste') === null);

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
