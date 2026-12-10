import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link, useNavigazione } from '../router';
import { useTitolo } from '../componenti/Struttura';
import { Etichetta } from '../componenti/Etichetta';
import { Voto } from '../componenti/Voto';
import type { SchedaPubblica } from '../dati/schedaPubblica';
import { euro, percentuale } from '../dati/formati';
import { DESCRIZIONE_ORIZZONTE, ETICHETTE_BREVI, SITUAZIONI_CON_CONTRATTO, TESTI_GRUPPO, eCompleto } from '../percorso/domande';
import { consiglia, iscPerOrizzonte, type Consiglio } from '../percorso/motore';
import { IPOTESI_STIMA, stimaPerScheda } from '../percorso/stima';
import { ricercaDaRisposte, risposteDaRicerca, stimaDaRicerca, type ParametriStimaUrl } from '../percorso/indirizzo';

const CAMPO = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-inchiostro';

const Cifra: React.FC<{ etichetta: string; valore: string; nota?: string }> = ({ etichetta, valore, nota }) => (
  <div>
    <dt className="text-sm text-inchiostro/80">{etichetta}</dt>
    <dd className="text-lg font-bold tabular-nums">{valore}</dd>
    {nota && <dd className="text-xs text-inchiostro/70">{nota}</dd>}
  </div>
);

type StimaBase = Omit<Parameters<typeof stimaPerScheda>[1], never>;

const Stima: React.FC<{ scheda: SchedaPubblica; base: StimaBase }> = ({ scheda, base }) => {
  const s = stimaPerScheda(scheda, base);
  if (!s) return <Cifra etichetta="Capitale stimato" valore="Non disponibile" nota="manca lo storico dei rendimenti" />;
  return (
    <Cifra
      etichetta="Capitale stimato a fine versamenti"
      valore={euro(Math.round(s.capitaleNetto / 100) * 100)}
      nota={`in euro di oggi; rendimento storico a ${s.rendimentoUsato.anni} ${s.rendimentoUsato.anni === 1 ? 'anno' : 'anni'}`}
    />
  );
};

const Scheda: React.FC<{ posizione?: number; consiglio: Consiglio; base: StimaBase }> = ({ posizione, consiglio, base }) => {
  const { scheda, isc, iscAnni, motivi } = consiglio;
  return (
    <li className="rounded-2xl border-2 border-accento-chiaro bg-white p-5 sm:p-6">
      <div className="flex items-start gap-4">
        {posizione !== undefined && (
          <span
            aria-label={`Posizione ${posizione}`}
            className={
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl font-extrabold ' +
              (posizione === 1 ? 'bg-marchio text-white' : 'bg-accento-chiaro text-marchio-scuro')
            }
          >
            {posizione}°
          </span>
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-inchiostro/80">{scheda.fondo}</p>
          <h3 className="text-xl font-bold text-marchio-scuro">{scheda.comparto}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <Etichetta>{scheda.tipo}</Etichetta>
            <Etichetta tono="verde">{scheda.categoriaEtichetta}</Etichetta>
          </div>
        </div>
      </div>

      <div className="mt-4"><Voto voto={scheda.voto} /></div>

      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Cifra etichetta={iscAnni ? `Costo annuo a ${iscAnni} anni` : 'Costo annuo'} valore={percentuale(isc)} />
        <Cifra etichetta="Rendimento medio, 10 anni" valore={percentuale(scheda.rendimenti.a10)} />
        <Stima scheda={scheda} base={base} />
      </dl>

      <ul className="mt-4 list-disc space-y-1 pl-5 text-inchiostro/90">
        {motivi.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>

      <Link a={`/fondo/${scheda.slug}`} className="mt-4 inline-flex min-h-11 items-center font-semibold text-marchio underline underline-offset-4">
        Vedi la scheda completa
      </Link>
    </li>
  );
};

export const Risultati: React.FC = () => {
  const { ricerca, vai } = useNavigazione();
  const risposte = useMemo(() => risposteDaRicerca(ricerca), [ricerca]);
  const [stima, setStima] = useState<ParametriStimaUrl>(() => stimaDaRicerca(ricerca));
  // il pannello della stima e aperto da computer e chiuso da telefono, dove spingerebbe in basso i risultati
  const [stimaAperta, setStimaAperta] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 768px)').matches);
  const completo = eCompleto(risposte);
  useTitolo(completo ? TESTI_GRUPPO[risposte.situazione!].titolo : 'I tuoi risultati');

  // risposte mancanti o indirizzo non valido: si riparte dal percorso
  useEffect(() => {
    if (!completo) vai(`/percorso${ricercaDaRisposte(risposte)}`, { sostituisci: true });
  }, [completo, risposte, vai]);

  // la stima si ricorda nell'indirizzo, cosi un ricaricamento non la perde
  useEffect(() => {
    if (!completo) return;
    const nuova = `/risultati${ricercaDaRisposte(risposte, stima)}`;
    if (nuova !== window.location.pathname + window.location.search) window.history.replaceState(null, '', nuova);
  }, [completo, risposte, stima]);

  const esito = useMemo(() => (completo ? consiglia(risposte, { massimo: 5 }) : null), [completo, risposte]);
  if (!completo || !esito) return null;

  const conContratto = SITUAZIONI_CON_CONTRATTO.includes(risposte.situazione!);
  const base: StimaBase = {
    anni: esito.orizzonteAnni!,
    contributoMensile: stima.contributoMensile,
    ral: stima.ral,
    versaTfr: conContratto && stima.versaTfr,
    contributoDatorePerc: conContratto ? stima.contributoDatorePerc : 0,
  };
  const testi = TESTI_GRUPPO[risposte.situazione!];
  const migliorDelFondo = esito.fondoDiCategoria?.consigliato ?? null;
  const consiglioCategoria: Consiglio | null = migliorDelFondo
    ? {
        scheda: migliorDelFondo,
        ...iscPerOrizzonte(migliorDelFondo, esito.orizzonteAnni!),
        motivi: [`Il comparto del fondo che corrisponde meglio alle tue risposte, per un orizzonte ${DESCRIZIONE_ORIZZONTE[risposte.orizzonte!]}.`],
      }
    : null;
  const aggiorna = (p: Partial<ParametriStimaUrl>) => setStima((s) => ({ ...s, ...p }));
  const numero = (v: string) => (v === '' ? 0 : Number(v.replace(',', '.')));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-balance text-3xl font-extrabold leading-tight text-marchio-scuro sm:text-4xl">{testi.titolo}</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-inchiostro">{testi.introduzione}</p>

      <section aria-labelledby="riepilogo" className="mt-5 flex flex-wrap items-center gap-2">
        <h2 id="riepilogo" className="sr-only">Le tue risposte</h2>
        {[ETICHETTE_BREVI.situazione[risposte.situazione!], ETICHETTE_BREVI.orizzonte[risposte.orizzonte!], ETICHETTE_BREVI.rischio[risposte.rischio!]].map((t) => (
          <span key={t} className="rounded-full border border-accento-chiaro bg-sfondo px-3 py-1 text-sm font-semibold text-marchio-scuro">{t}</span>
        ))}
        <Link a={`/percorso${ricercaDaRisposte(risposte)}`} className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-marchio underline underline-offset-4">
          Modifica
        </Link>
      </section>

      {esito.fondoDiCategoria && (
        <section aria-labelledby="categoria" className="mt-10 rounded-2xl border-2 border-marchio p-5 sm:p-6">
          <h2 id="categoria" className="text-2xl font-bold text-marchio-scuro">Il fondo di categoria del tuo contratto</h2>
          <p className="mt-2 text-lg">
            Per il tuo settore ({esito.fondoDiCategoria.contratto.etichetta}) esiste un fondo dedicato:{' '}
            <span className="font-bold">{esito.fondoDiCategoria.contratto.fondo}</span>. Ci si può iscrivere se si lavora in questo settore.
            Verifica nel tuo contratto se è previsto anche un contributo del datore di lavoro.
          </p>
          {consiglioCategoria && (
            <ul className="mt-4">
              <Scheda consiglio={consiglioCategoria} base={base} />
            </ul>
          )}
          <Link
            a={`/fondi?${new URLSearchParams({ q: esito.fondoDiCategoria.contratto.fondo }).toString()}`}
            className="mt-4 inline-flex min-h-11 items-center font-semibold text-marchio underline underline-offset-4"
          >
            Vedi tutti i comparti di questo fondo
          </Link>
        </section>
      )}

      <details
        open={stimaAperta}
        onToggle={(e) => setStimaAperta((e.currentTarget as HTMLDetailsElement).open)}
        className="group mt-8 rounded-2xl border border-accento-chiaro p-5 sm:p-6"
      >
        <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3">
          <h2 id="stima" className="flex-1 text-xl font-bold text-marchio-scuro sm:text-2xl">Quanto potresti accumulare</h2>
          <ChevronDown aria-hidden="true" className="h-6 w-6 text-marchio transition-transform group-open:rotate-180" />
          <span className="mt-1 block w-full text-sm text-inchiostro/80">
            Stima con {stima.contributoMensile} € al mese e reddito di {stima.ral.toLocaleString('it-IT')} €{conContratto && stima.versaTfr ? ', TFR compreso' : ''}.{' '}
            <span className="font-semibold text-marchio underline underline-offset-4">{stimaAperta ? 'Chiudi' : 'Cambia i valori'}</span>
          </span>
        </summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label>
            <span className="text-sm font-semibold">Quanto versi al mese (euro)</span>
            <input type="number" inputMode="decimal" min={0} max={5000} step={10} value={stima.contributoMensile}
              onChange={(e) => aggiorna({ contributoMensile: Math.min(5000, Math.max(0, numero(e.target.value))) })} className={CAMPO} />
          </label>
          <label>
            <span className="text-sm font-semibold">Reddito annuo lordo (euro)</span>
            <input type="number" inputMode="decimal" min={0} max={500000} step={1000} value={stima.ral}
              onChange={(e) => aggiorna({ ral: Math.min(500000, Math.max(0, numero(e.target.value))) })} className={CAMPO} />
          </label>
          {conContratto && (
            <>
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" checked={stima.versaTfr} onChange={(e) => aggiorna({ versaTfr: e.target.checked })} className="h-5 w-5 accent-marchio" />
                <span className="text-sm font-semibold">Destino al fondo anche il TFR</span>
              </label>
              <label>
                <span className="text-sm font-semibold">Contributo del datore di lavoro (% del reddito)</span>
                <input type="number" inputMode="decimal" min={0} max={10} step={0.1} value={stima.contributoDatorePerc}
                  onChange={(e) => aggiorna({ contributoDatorePerc: Math.min(10, Math.max(0, numero(e.target.value))) })} className={CAMPO} />
              </label>
            </>
          )}
        </div>
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-marchio">Come viene calcolata la stima</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-inchiostro/90">
            {IPOTESI_STIMA.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </details>
      </details>

      <section aria-labelledby="elenco" className="mt-8">
        <h2 id="elenco" className="text-2xl font-bold text-marchio-scuro">I fondi che corrispondono alle tue risposte</h2>
        {esito.consigliati.length === 0 ? (
          <p className="mt-3 text-lg">Con queste risposte non abbiamo trovato comparti. Prova a cambiarle.</p>
        ) : (
          <ol className="mt-4 grid gap-4">
            {esito.consigliati.map((c, i) => <Scheda key={c.scheda.slug} posizione={i + 1} consiglio={c} base={base} />)}
          </ol>
        )}
        <p className="mt-4">
          <Link a="/classifica" className="font-semibold text-marchio underline underline-offset-4">Guarda la classifica di tutti i fondi</Link>
        </p>
      </section>

      <aside className="mt-10 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950" aria-label="Avvertenze">
        <p className="font-semibold">Informazioni a scopo informativo</p>
        <p className="mt-1">
          Quanto vedi qui non è un consiglio di acquisto né una raccomandazione di investimento. I rendimenti passati non sono indicativi di
          quelli futuri. Il voto è una valutazione proprietaria di Accademia Previdenza.
        </p>
      </aside>

      <aside className="mt-8 rounded-2xl bg-gradient-to-br from-marchio-vivo via-marchio to-marchio-scuro p-6 text-white sm:p-8">
        <h2 className="text-xl font-bold">Vuoi parlarne con un consulente?</h2>
        <p className="mt-2 max-w-2xl text-white/90">Lasciaci i tuoi recapiti: un consulente di Accademia Previdenza ti ricontatta.</p>
        <Link a={`/contatto${ricercaDaRisposte(risposte)}${ricercaDaRisposte(risposte) ? '&' : '?'}da=%2Frisultati`} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-white px-6 font-semibold text-marchio-scuro transition-colors hover:bg-accento-chiaro">
          Parla con un consulente
        </Link>
      </aside>
    </div>
  );
};
