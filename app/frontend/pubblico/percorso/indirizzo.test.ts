/**
 * Test della lettura e scrittura delle risposte nell'indirizzo.
 * Eseguire: npx tsx pubblico/percorso/indirizzo.test.ts
 */
import { CONTRATTI } from '../dati/fondiDiCategoria';
import { STIMA_PREDEFINITA, ricercaDaRisposte, risposteDaRicerca, stimaDaRicerca } from './indirizzo';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}
const uguali = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

console.log('== risposte ==');
const completa = { situazione: 'autonomo', orizzonte: 'lungo', rischio: 'alto' } as const;
check('andata e ritorno', uguali(risposteDaRicerca(ricercaDaRisposte(completa)), completa));
check('con il contratto', uguali(risposteDaRicerca(ricercaDaRisposte({ ...completa, situazione: 'dipendente', contratto: CONTRATTI[0].id })),
  { situazione: 'dipendente', orizzonte: 'lungo', rischio: 'alto', contratto: CONTRATTI[0].id }));
check('tutti i 32 contratti sopravvivono all\'indirizzo', CONTRATTI.every((c) => risposteDaRicerca(ricercaDaRisposte({ contratto: c.id })).contratto === c.id));
check('nessuna risposta: indirizzo vuoto', ricercaDaRisposte({}) === '');
check('valori inventati vengono ignorati', uguali(risposteDaRicerca('?s=hacker&o=mai&r=tutto'), {}));
check('contratto inesistente ignorato', risposteDaRicerca('?c=non-esiste').contratto === undefined);
check('parametri doppi o strani non rompono nulla', uguali(risposteDaRicerca('?s=autonomo&s=altro&o=&r=<script>'), { situazione: 'autonomo' }));
check('l\'ordine dei parametri non conta', uguali(risposteDaRicerca('?r=basso&o=breve&s=altro'), { situazione: 'altro', orizzonte: 'breve', rischio: 'basso' }));
check('senza il punto interrogativo funziona lo stesso', uguali(risposteDaRicerca('s=altro'), { situazione: 'altro' }));

console.log('== parametri della stima ==');
check('senza parametri: valori di esempio', uguali(stimaDaRicerca(''), STIMA_PREDEFINITA));
check('il TFR non e preselezionato (stima prudente)', STIMA_PREDEFINITA.versaTfr === false);
const st = { contributoMensile: 250, ral: 42000, versaTfr: true, contributoDatorePerc: 1.5 };
check('andata e ritorno', uguali(stimaDaRicerca(ricercaDaRisposte(completa, st)), st));
check('i valori predefiniti non sporcano l\'indirizzo', ricercaDaRisposte(completa, STIMA_PREDEFINITA) === ricercaDaRisposte(completa));
check('virgola decimale accettata', stimaDaRicerca('?dp=1,5').contributoDatorePerc === 1.5);
check('numeri enormi limitati', stimaDaRicerca('?m=99999999').contributoMensile === 5000 && stimaDaRicerca('?ral=99999999').ral === 500000);
check('numeri negativi limitati a zero', stimaDaRicerca('?m=-50').contributoMensile === 0);
check('testo al posto dei numeri: valore di esempio', stimaDaRicerca('?m=abc&ral=xyz').contributoMensile === STIMA_PREDEFINITA.contributoMensile && stimaDaRicerca('?ral=xyz').ral === STIMA_PREDEFINITA.ral);
check('tfr vale solo con 1', stimaDaRicerca('?tfr=1').versaTfr && !stimaDaRicerca('?tfr=true').versaTfr && !stimaDaRicerca('?tfr=0').versaTfr);

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
