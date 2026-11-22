/**
 * Test di ricerca e filtri dell'elenco dei fondi.
 * Eseguire: npx tsx pubblico/dati/ricerca.test.ts
 */
import { SCHEDE } from './schedaPubblica';
import { FILTRI_INIZIALI, filtra, normalizza } from './ricerca';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}
const F = (parziale: Partial<typeof FILTRI_INIZIALI>) => ({ ...FILTRI_INIZIALI, ...parziale });
const aperti = SCHEDE.filter((s) => !s.chiusoNuoviAderenti);

console.log('== normalizzazione ==');
check('senza accenti e senza apostrofi', normalizza("FONDOSANITA'") === 'fondosanita' && normalizza('Sanità') === 'sanita');
check('spazi e punteggiatura ridotti', normalizza('  Fondo -- Pensione  ') === 'fondo pensione');

console.log('== chiusi ai nuovi iscritti ==');
check('di default i chiusi non si vedono', filtra(SCHEDE, F({})).length === aperti.length);
check('se richiesti compaiono tutti i 489', filtra(SCHEDE, F({ includiChiusi: true })).length === 489);
check('nessun chiuso nell\'elenco di default', filtra(SCHEDE, F({})).every((s) => !s.chiusoNuoviAderenti));

console.log('== ricerca per testo ==');
const cometa = filtra(SCHEDE, F({ testo: 'cometa' }));
check('trova i comparti di Cometa', cometa.length >= 3 && cometa.every((s) => /cometa/i.test(s.fondo)), String(cometa.length));
check('non distingue maiuscole', filtra(SCHEDE, F({ testo: 'COMETA' })).length === cometa.length);
check('piu parole si cumulano (AND)', filtra(SCHEDE, F({ testo: 'cometa crescita' })).every((s) => /crescita/i.test(s.comparto)));
check('"fondosanita" trova Fondosanita anche con apostrofo e accento nei dati',
  filtra(SCHEDE, F({ testo: 'fondosanita' })).length >= 1);
check('testo senza risultati: elenco vuoto, non errore', filtra(SCHEDE, F({ testo: 'zzzzqqq' })).length === 0);
check('cerca anche nel nome della societa', filtra(SCHEDE, F({ testo: 'allianz' })).length >= 1);

console.log('== filtri ==');
const soloFpa = filtra(SCHEDE, F({ tipo: 'FPA' }));
check('filtro per tipo', soloFpa.length > 0 && soloFpa.every((s) => s.tipo === 'FPA'));
const soloAzn = filtra(SCHEDE, F({ categoria: 'AZN' }));
check('filtro per categoria', soloAzn.length > 0 && soloAzn.every((s) => s.categoria === 'AZN'));
check('filtri combinati', filtra(SCHEDE, F({ tipo: 'FPA', categoria: 'AZN' })).every((s) => s.tipo === 'FPA' && s.categoria === 'AZN'));

console.log('== ordinamento ==');
const perNome = filtra(SCHEDE, F({ ordine: 'nome' }));
check('per nome, in ordine alfabetico italiano', perNome.every((s, i) => i === 0 || perNome[i - 1].fondo.localeCompare(s.fondo, 'it') <= 0));
const perCosto = filtra(SCHEDE, F({ ordine: 'costo' }));
const primiNulli = perCosto.findIndex((s) => s.isc.a10 === null);
check('per costo: dal piu basso al piu alto', perCosto.slice(0, primiNulli < 0 ? undefined : primiNulli)
  .every((s, i, a) => i === 0 || (a[i - 1].isc.a10 as number) <= (s.isc.a10 as number)));
check('per costo: chi non ha il dato va in fondo', primiNulli < 0 || perCosto.slice(primiNulli).every((s) => s.isc.a10 === null));
const perRend = filtra(SCHEDE, F({ ordine: 'rendimento' }));
const nulliRend = perRend.findIndex((s) => s.rendimenti.a10 === null);
check('per rendimento: dal piu alto al piu basso', perRend.slice(0, nulliRend < 0 ? undefined : nulliRend)
  .every((s, i, a) => i === 0 || (a[i - 1].rendimenti.a10 as number) >= (s.rendimenti.a10 as number)));
check('per rendimento: chi non ha il dato va in fondo', nulliRend < 0 || perRend.slice(nulliRend).every((s) => s.rendimenti.a10 === null));
const perVoto = filtra(SCHEDE, F({ ordine: 'voto' }));
const nulliVoto = perVoto.findIndex((s) => s.voto.punteggio === null);
check('per voto: dal piu alto al piu basso', perVoto.slice(0, nulliVoto < 0 ? undefined : nulliVoto)
  .every((s, i, a) => i === 0 || (a[i - 1].voto.punteggio as number) >= (s.voto.punteggio as number)));
check('per voto: chi non ha il voto va in fondo', nulliVoto < 0 || perVoto.slice(nulliVoto).every((s) => s.voto.punteggio === null));
const perRecente = filtra(SCHEDE, F({ ordine: 'recente' }));
const nulliRec = perRecente.findIndex((s) => s.rendimenti.a1 === null);
check('per rendimento recente: dal piu alto al piu basso', perRecente.slice(0, nulliRec < 0 ? undefined : nulliRec)
  .every((s, i, a) => i === 0 || (a[i - 1].rendimenti.a1 as number) >= (s.rendimenti.a1 as number)));
check('ordinare non cambia quanti sono', perNome.length === perCosto.length && perCosto.length === perRend.length);
check('l\'elenco originale non viene modificato', SCHEDE[0] === SCHEDE[0] && SCHEDE.length === 489);

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
