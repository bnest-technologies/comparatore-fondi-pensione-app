/**
 * Prova di tutte le 489 schede pubbliche, una per una: il contratto le promette tutte e nessuna
 * deve mostrare valori grezzi, campi vuoti o link non sicuri.
 * Eseguire: npx tsx pubblico/pagine/Scheda.test.tsx
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}

// il router legge window all'avvio: in Node basta un finto window
(globalThis as any).window = {
  location: { pathname: '/', search: '' },
  addEventListener() {}, removeEventListener() {}, history: {}, scrollTo() {},
};

const { SCHEDE } = await import('../dati/schedaPubblica');
const { Router } = await import('../router');
const { ContenutoScheda } = await import('./Scheda');

const decodifica = (h: string) => h.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const pagine = SCHEDE.map((s) => ({ s, html: renderToStaticMarkup(<Router><ContenutoScheda scheda={s} /></Router>) }));

console.log('== ognuna delle schede ==');
check('489 pagine prodotte', pagine.length === 489);
check('ogni pagina ha un solo titolo con il nome del comparto',
  pagine.every(({ s, html }) => (html.match(/<h1/g) ?? []).length === 1 && decodifica(html).includes(s.comparto)));
check('ogni pagina riporta il nome del fondo', pagine.every(({ s, html }) => decodifica(html).includes(s.fondo)));
check('nessuna pagina mostra null, undefined, NaN o [object]',
  pagine.every(({ html }) => !/>[^<]*(null|undefined|NaN|\[object)[^<]*</.test(html)));
check('nessun campo vuoto (<dd></dd>, <td></td>)', pagine.every(({ html }) => !/<dd[^>]*><\/dd>|<td[^>]*><\/td>/.test(html)));
check('costi e rendimenti presenti come tabelle con didascalia', pagine.every(({ html }) => (html.match(/<caption/g) ?? []).length === 2));
check('ogni pagina porta al contatto con un consulente, ricordando da quale scheda arriva',
  pagine.every(({ s, html }) => html.includes(`href="/contatto?da=%2Ffondo%2F${s.slug}"`)));
// 8 documenti di Cattolica Previdenza sono pubblicati dal fondo su http: non si forza https
// senza sapere se il sito risponde. Si accettano solo http e https, mai altri schemi.
check('i link esterni sono solo http o https, si aprono in nuova scheda e sono protetti',
  pagine.every(({ html }) => {
    const esterni = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)].filter((m) => /^[a-z][a-z0-9+.-]*:/i.test(m[1]));
    return esterni.every((m) => /^https?:\/\//.test(m[1]) && /rel="noopener noreferrer"/.test(m[0]) && /target="_blank"/.test(m[0]));
  }));
check('nessun link javascript: o data:', pagine.every(({ html }) => !/href="(javascript|data):/i.test(html)));

console.log('== voto a stelle ==');
check('ogni scheda ha la sezione del voto con la cautela sul consiglio di acquisto',
  pagine.every(({ html }) => html.includes('Il voto di Accademia Previdenza') && html.includes('non è un consiglio di acquisto') && html.includes('scala di lettura semplificata')));
const votate = pagine.filter(({ s }) => s.voto.punteggio !== null);
check('con il voto: punteggio in italiano e descrizione per chi usa lo screen reader',
  votate.length > 400 && votate.every(({ s, html }) => html.includes(Math.max(0, Math.min(10, s.voto.punteggio!)).toFixed(1).replace('.', ',') + ' su 10') && /role="img" aria-label="Voto /.test(html)));
const nonVotate = pagine.filter(({ s }) => s.voto.punteggio === null);
check('senza il voto lo dice e ne spiega il motivo', nonVotate.length > 0 && nonVotate.every(({ html }) => html.includes('Voto non calcolabile:')));
check('mai la classe A-E', pagine.every(({ html }) => !/Classe [A-E]|classe di rating/i.test(html)));

console.log('== casi particolari ==');
const chiusi = pagine.filter(({ s }) => s.chiusoNuoviAderenti);
check('i chiusi lo dicono chiaramente, due volte (etichetta e avviso)',
  chiusi.length > 0 && chiusi.every(({ html }) => (html.match(/Chiuso ai nuovi iscritti/g) ?? []).length === 1 && html.includes('è chiuso ai nuovi iscritti')));
check('gli altri non lo dicono', pagine.filter(({ s }) => !s.chiusoNuoviAderenti).every(({ html }) => !/chiuso ai nuovi iscritti/i.test(html)));
const negoziali = pagine.filter(({ s }) => s.contrattoRiferimento);
check('i fondi di categoria mostrano a chi sono riservati',
  negoziali.length > 0 && negoziali.every(({ s, html }) => html.includes('Fondo di categoria') && decodifica(html).includes(s.contrattoRiferimento!)));
check('gli altri non parlano di fondo di categoria', pagine.filter(({ s }) => !s.contrattoRiferimento).every(({ html }) => !html.includes('Fondo di categoria')));
const senzaCosti = pagine.filter(({ s }) => Object.values(s.isc).every((v) => v === null));
check('senza dati sui costi la scheda lo dice invece di restare vuota',
  senzaCosti.length > 0 && senzaCosti.every(({ html }) => html.includes('Non disponibile')), `${senzaCosti.length} schede`);
check('la cautela sui rendimenti passati e sempre presente', pagine.every(({ html }) => html.includes('I rendimenti passati non sono indicativi')));

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
