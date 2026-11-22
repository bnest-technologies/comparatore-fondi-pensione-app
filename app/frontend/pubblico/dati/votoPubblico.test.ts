/**
 * Test della scala di lettura del voto per il pubblico.
 * Eseguire: npx tsx pubblico/dati/votoPubblico.test.ts
 */
import { NODI_VOTO, votoPubblico } from './votoPubblico';
import { SCHEDE } from './schedaPubblica';
import { pensionFundsData } from '../../data/funds';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}

console.log('== forma della scala ==');
check('i nodi sono ordinati e crescenti, in entrata e in uscita',
  NODI_VOTO.every((n, i) => i === 0 || (n[0] > NODI_VOTO[i - 1][0] && n[1] > NODI_VOTO[i - 1][1])));
check('i nodi toccano i valori attesi', NODI_VOTO.every(([g, p]) => votoPubblico(g) === p));
check('in alto il voto e quello vero: da 8 a 10 non cambia', [8, 8.5, 9, 9.7, 10].every((v) => votoPubblico(v) === v));
check('in basso si comprime: nessun voto scende sotto 2', votoPubblico(-4.7) === 2.1 && votoPubblico(-100) === 2 && votoPubblico(-5) === 2);
check('in alto non supera 10', votoPubblico(25) === 10);
check('il voto grezzo zero non si legge piu come zero', votoPubblico(0)! >= 3);
check('assente o non numerico -> null', votoPubblico(null) === null && votoPubblico(undefined) === null && votoPubblico(Number.NaN) === null);

console.log('== non cambia l\'ordine dei comparti ==');
const passo = Array.from({ length: 1500 }, (_, i) => -6 + i * 0.011);
check('monotona: un voto piu alto non diventa mai piu basso', passo.every((v, i) => i === 0 || votoPubblico(v)! >= votoPubblico(passo[i - 1])!));
const conVoto = SCHEDE.filter((s) => s.voto.punteggioGrezzo !== null);
let ordineOk = true;
const perGrezzo = [...conVoto].sort((a, b) => a.voto.punteggioGrezzo! - b.voto.punteggioGrezzo!);
for (let i = 1; i < perGrezzo.length; i++) if (perGrezzo[i].voto.punteggio! < perGrezzo[i - 1].voto.punteggio!) ordineOk = false;
check('sui 437 comparti con voto l\'ordine e identico a quello del voto grezzo', conVoto.length === 437 && ordineOk, String(conVoto.length));
check('continua: due voti vicinissimi restano vicini (scarto massimo 0,3)',
  passo.every((v, i) => i === 0 || Math.abs(votoPubblico(v)! - votoPubblico(passo[i - 1])!) <= 0.3));

console.log('== effetto sui dati veri ==');
const pub = conVoto.map((s) => s.voto.punteggio!).sort((a, b) => a - b);
const mediana = (v: number[]) => v[Math.floor((v.length - 1) / 2)];
check('nessun comparto sotto il 2', pub[0] >= 2, String(pub[0]));
check('tutti entro 10', pub[pub.length - 1] <= 10);
check('la mediana non e piu sotto 3 (prima era 0,9)', mediana(pub) >= 3 && mediana(pub) < 5, String(mediana(pub)));
check('i migliori restano i migliori: il massimo non cambia', Math.max(...conVoto.map((s) => s.voto.punteggioGrezzo!)) === pub[pub.length - 1]);
check('la scheda conserva il voto grezzo, quello dei consulenti',
  SCHEDE.every((s) => s.voto.punteggioGrezzo === (pensionFundsData.find((f) => f.id === s.slug)!.rating.ratingScore ?? null)));
check('le stelle partono dal voto per il pubblico', conVoto.every((s) => s.voto.stelle === Math.round(s.voto.punteggio!) / 2));
check('almeno una stella per chi ha il voto', conVoto.every((s) => s.voto.stelle! >= 1));

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
