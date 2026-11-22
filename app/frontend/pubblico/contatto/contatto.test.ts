/**
 * Test del modulo di contatto: validazione, richiesta e invio.
 * Eseguire: npx tsx pubblico/contatto/contatto.test.ts
 */
import { MODULO_VUOTO, VERSIONE_INFORMATIVA, costruisciRichiesta, origineSicura, valida, type Modulo } from './validazione';
import { MESSAGGI_ERRORE, inviaRichiesta } from './invio';

let passati = 0, falliti = 0;
function check(nome: string, ok: boolean, dettaglio = '') {
  if (ok) { passati++; console.log(`  ok   ${nome}`); }
  else { falliti++; console.log(`  FALLITO  ${nome} ${dettaglio}`); }
}
const buono: Modulo = { nome: 'Mario Rossi', email: 'mario.rossi@example.com', telefono: '+39 333 1234567', messaggio: '', consenso: true };
const con = (p: Partial<Modulo>): Modulo => ({ ...buono, ...p });

console.log('== validazione ==');
check('un modulo corretto non ha errori', Object.keys(valida(buono)).length === 0);
check('il modulo vuoto li ha tutti (tranne il messaggio, facoltativo)', Object.keys(valida(MODULO_VUOTO)).sort().join() === 'consenso,email,nome,telefono');
check('nome troppo corto', Boolean(valida(con({ nome: 'M' })).nome));
check('nome fatto di soli spazi', Boolean(valida(con({ nome: '    ' })).nome));
check('nome troppo lungo', Boolean(valida(con({ nome: 'x'.repeat(101) })).nome));
for (const email of ['mario', 'mario@', 'mario@example', '@example.com', 'ma rio@example.com', 'a@b.c', 'a@@b.it', 'mario@example.com\nBcc: x@y.it'])
  check(`email non valida: ${JSON.stringify(email).slice(0, 36)}`, Boolean(valida(con({ email })).email));
for (const email of ['mario.rossi@example.com', 'm_r+tag@mail.example.it', ' mario@example.com '])
  check(`email valida: ${JSON.stringify(email)}`, !valida(con({ email })).email);
for (const telefono of ['333 1234567', '+39 333 1234567', '(02) 1234-5678', '0039.333.1234567'])
  check(`telefono valido: ${telefono}`, !valida(con({ telefono })).telefono);
for (const telefono of ['abc', '123', '12345', '1'.repeat(16), '333 <script>', '+39 333 12345x'])
  check(`telefono non valido: ${telefono}`, Boolean(valida(con({ telefono })).telefono));
check('messaggio fino a 1000 caratteri', !valida(con({ messaggio: 'x'.repeat(1000) })).messaggio);
check('messaggio oltre 1000 caratteri', Boolean(valida(con({ messaggio: 'x'.repeat(1001) })).messaggio));
check('senza consenso non si procede', Boolean(valida(con({ consenso: false })).consenso));
check('gli errori sono frasi in italiano, non codici', Object.values(valida(MODULO_VUOTO)).every((m) => /[a-zàèéìòù ]{12,}/.test(m!)));

console.log('== richiesta ==');
const ctx = { origine: '/risultati', contesto: { s: 'autonomo' }, sitoWeb: '', msCompilazione: 12345.6 };
const r = costruisciRichiesta(con({ nome: '  Mario   Rossi ', telefono: ' 333 1234567 ' }), ctx);
check('spazi ripuliti', r.nome === 'Mario Rossi' && r.telefono === '333 1234567');
check('porta la versione dell\'informativa accettata', r.consenso === true && r.consenso_versione === VERSIONE_INFORMATIVA);
check('porta il contesto e il tempo di compilazione intero', r.contesto.s === 'autonomo' && r.ms_compilazione === 12346 && r.origine === '/risultati');
check('il campo trappola parte com\'e (vuoto)', r.sito_web === '');
check('ha solo i campi che il backend accetta', Object.keys(r).sort().join() === 'consenso,consenso_versione,contesto,email,messaggio,ms_compilazione,nome,origine,sito_web,telefono');
check('il tempo non puo essere negativo', costruisciRichiesta(buono, { ...ctx, msCompilazione: -5 }).ms_compilazione === 0);

console.log('== origine ==');
check('percorso interno accettato', origineSicura('/fondo/fpn-1-crescita') === '/fondo/fpn-1-crescita');
check('indirizzo esterno rifiutato', origineSicura('https://evil.example') === '' && origineSicura('//evil.example') === '');
check('javascript: e caratteri strani rifiutati', origineSicura('javascript:alert(1)') === '' && origineSicura('/a b') === '' && origineSicura('/<x>') === '');
check('vuoto e null', origineSicura('') === '' && origineSicura(null) === '');

console.log('== invio ==');
const risposta = (stato: number, corpo?: unknown) => (async () => new Response(corpo === undefined ? null : JSON.stringify(corpo), { status: stato })) as unknown as typeof fetch;
const prova = (f: typeof fetch) => inviaRichiesta(r, { fetchFn: f, base: 'https://api.example' });
const chiamate: Array<{ url: string; init: RequestInit }> = [];
const registra = (async (url: string, init: RequestInit) => { chiamate.push({ url, init }); return new Response('{"esito":"inviata"}', { status: 202 }); }) as unknown as typeof fetch;
check('202 -> ok', (await prova(risposta(202, { esito: 'inviata' }))).ok === true);
check('422 -> dati non validi', JSON.stringify(await prova(risposta(422, {}))) === '{"ok":false,"codice":"non_valido"}');
check('429 troppo veloce', JSON.stringify(await prova(risposta(429, { detail: { codice: 'troppo_veloce' } }))) === '{"ok":false,"codice":"troppo_veloce"}');
check('429 troppe richieste', JSON.stringify(await prova(risposta(429, { detail: { codice: 'troppe_richieste' } }))) === '{"ok":false,"codice":"troppe_richieste"}');
check('429 senza corpo leggibile -> troppe richieste', JSON.stringify(await prova(risposta(429))) === '{"ok":false,"codice":"troppe_richieste"}');
check('503 -> servizio', JSON.stringify(await prova(risposta(503, { detail: { codice: 'invio_fallito' } }))) === '{"ok":false,"codice":"servizio"}');
check('500 -> servizio', JSON.stringify(await prova(risposta(500))) === '{"ok":false,"codice":"servizio"}');
check('rete assente -> rete', JSON.stringify(await prova((async () => { throw new TypeError('rete'); }) as unknown as typeof fetch)) === '{"ok":false,"codice":"rete"}');
const lenta = ((_u: string, init: RequestInit) => new Promise((_ok, no) => init.signal!.addEventListener('abort', () => no(new DOMException('x', 'AbortError'))))) as unknown as typeof fetch;
check('timeout -> rete', JSON.stringify(await inviaRichiesta(r, { fetchFn: lenta, base: '', timeoutMs: 30 })) === '{"ok":false,"codice":"rete"}');
await inviaRichiesta(r, { fetchFn: registra, base: 'https://api.example/' });
check('indirizzo giusto, senza doppia barra', chiamate[0].url === 'https://api.example/api/pubblico/contatto');
check('metodo POST con JSON', chiamate[0].init.method === 'POST' && (chiamate[0].init.headers as Record<string, string>)['Content-Type'] === 'application/json');
check('il corpo e la richiesta', JSON.parse(chiamate[0].init.body as string).email === 'mario.rossi@example.com');
check('nessuna credenziale ne cookie inviati', chiamate[0].init.credentials === undefined);
check('ogni errore ha il suo messaggio in italiano', (['troppo_veloce', 'troppe_richieste', 'servizio', 'rete', 'non_valido'] as const).every((c) => MESSAGGI_ERRORE[c].length > 20));

console.log(`\n${passati} test superati, ${falliti} falliti`);
if (falliti > 0) process.exit(1);
