/**
 * Test del collegamento alla pagina di contatto.
 * Eseguire: npx tsx pubblico/contatto/collegamento.test.ts
 */
import { collegamentoContatto } from './collegamento';
import { origineSicura } from './validazione';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}
const q = (u: string) => new URLSearchParams(u.split('?')[1] ?? '');

check('dalla home porta la provenienza', collegamentoContatto('/', '') === '/contatto?da=%2F');
check('da una scheda porta la scheda', q(collegamentoContatto('/fondo/fpn-1-crescita', '')).get('da') === '/fondo/fpn-1-crescita');
const r = collegamentoContatto('/risultati', '?s=autonomo&o=lungo&r=alto&c=x-y&m=200&ral=30000');
check('dai risultati porta le risposte', q(r).get('s') === 'autonomo' && q(r).get('o') === 'lungo' && q(r).get('r') === 'alto' && q(r).get('c') === 'x-y');
check('...ma non i parametri della stima', !q(r).has('m') && !q(r).has('ral'));
check('...e la provenienza', q(r).get('da') === '/risultati');
check('sulla pagina di contatto non rimanda a se stessa come provenienza', !q(collegamentoContatto('/contatto', '?da=%2Ffondi')).has('da'));
check('la provenienza passa il filtro di sicurezza della pagina di contatto',
  ['/', '/fondi', '/fondo/fpn-1-crescita', '/risultati'].every((p) => origineSicura(q(collegamentoContatto(p, '')).get('da')) === p));
check('parametri sconosciuti ignorati', !q(collegamentoContatto('/fondi', '?q=cometa&hack=1')).has('hack'));

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
