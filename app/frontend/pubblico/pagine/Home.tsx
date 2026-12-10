import React, { Suspense, lazy } from 'react';
import { BarChart3, BadgeCheck, Calculator, ChevronDown, Database } from 'lucide-react';
import { Link } from '../router';
import { useTitolo } from '../componenti/Struttura';
import { VERSIONE_PROVA } from '../ambiente';

const MiglioriFondi = lazy(() => import('../componenti/MiglioriFondi'));

/**
 * Su telefono la sezione iniziale e alta quanto lo schermo meno l'intestazione (4rem): la sezione dopo non si
 * intravede prima di scorrere. Nella versione di prova c'e anche l'avviso in alto (1.75rem).
 */
const ALTEZZA_INIZIALE = VERSIONE_PROVA ? 'max-lg:min-h-[calc(100svh-5.75rem)]' : 'max-lg:min-h-[calc(100svh-4rem)]';

/** Solo affermazioni vere e verificabili: niente numeri di utenti, urgenze o "il migliore". */
const PUNTI_FORZA = [
  { icona: BarChart3, titolo: '489 comparti a confronto', testo: 'Fondi negoziali, fondi aperti e PIP, con i dati ufficiali.' },
  { icona: Database, titolo: 'Fonte dei dati: COVIP', testo: 'Costi e rendimenti sono quelli pubblicati dalla COVIP.' },
  { icona: BadgeCheck, titolo: 'Gratuito, senza registrazione', testo: 'Rispondi e confronta senza lasciare i tuoi dati.' },
  { icona: Calculator, titolo: 'Stima in euro di oggi', testo: 'Quanto potresti accumulare, anche con TFR e contributo del datore.' },
] as const;

const PASSI = [
  { numero: '1', titolo: 'Rispondi a tre domande', testo: 'Che lavoro fai, quando pensi di andare in pensione, come vivi le oscillazioni.' },
  { numero: '2', titolo: 'Confronta i fondi', testo: 'Vedi i fondi che corrispondono alle tue risposte, con costi, rendimenti e voto.' },
  { numero: '3', titolo: 'Scopri quanto potresti accumulare', testo: 'Una stima indicativa, che cambia con quanto versi.' },
] as const;

/** Solo decorativa: richiama le schede dei risultati con forme e stelle, senza numeri inventati. */
const Illustrazione: React.FC = () => (
  <div aria-hidden="true" className="relative hidden h-80 lg:block">
    {[
      { cls: 'left-10 top-0 rotate-[-4deg] opacity-70', stelle: 3 },
      { cls: 'left-4 top-12 rotate-[2deg] opacity-85', stelle: 4 },
      { cls: 'left-0 top-24 rotate-0', stelle: 5 },
    ].map(({ cls, stelle }, i) => (
      <div key={i} className={`absolute w-80 rounded-2xl border border-accento-chiaro bg-white p-5 shadow-lg ${cls}`}>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-marchio text-lg font-extrabold text-white">{3 - i}°</span>
          <div className="flex-1 space-y-2">
            <div className="h-2.5 w-3/4 rounded-full bg-accento-chiaro" />
            <div className="h-3 w-1/2 rounded-full bg-marchio/80" />
          </div>
        </div>
        <div className="mt-4 text-xl tracking-wider text-amber-500">{'★'.repeat(stelle)}<span className="text-slate-300">{'★'.repeat(5 - stelle)}</span></div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[0, 1, 2].map((k) => (
            <div key={k} className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-accento-chiaro" />
              <div className="h-3 w-2/3 rounded-full bg-inchiostro/20" />
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);

export const Home: React.FC = () => {
  useTitolo();
  return (
    <>
      <section className={`relative flex flex-col overflow-hidden bg-gradient-to-b from-sfondo via-sfondo to-white ${ALTEZZA_INIZIALE}`}>
        <div aria-hidden="true" className="alone-accento pointer-events-none absolute -right-32 -top-40 h-[34rem] w-[34rem]" />
        <div aria-hidden="true" className="alone-accento pointer-events-none absolute -bottom-40 -left-32 h-80 w-80 opacity-60" />
        <div className="relative mx-auto grid w-full max-w-6xl flex-1 content-center items-center gap-10 px-4 py-10 max-[380px]:py-3 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-[1.25fr_1fr]">
          <div>
          <p className="inline-flex rounded-full border border-accento/50 bg-white px-3 py-1 text-sm font-semibold text-marchio-scuro max-[380px]:py-0.5 max-[380px]:text-xs">
            Gratuito · senza registrazione
          </p>
          <h1 className="mt-4 max-w-3xl text-balance text-4xl font-extrabold max-[380px]:mt-3 max-[380px]:text-[2rem] leading-tight tracking-tight text-marchio-scuro sm:text-5xl lg:text-6xl">
            Trova il fondo pensione adatto a te.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-inchiostro max-[380px]:mt-3 max-[380px]:text-base sm:text-xl">
            Rispondi a tre domande: ti mostriamo i fondi che corrispondono, con costi e rendimenti in chiaro, e una stima di quanto potresti
            mettere da parte.
          </p>
          <div className="mt-8 flex flex-col gap-3 max-[380px]:mt-5 sm:flex-row sm:items-center sm:gap-4">
            <Link
              a="/percorso"
              className="inline-flex min-h-14 items-center justify-center rounded-xl max-[380px]:min-h-12 bg-marchio px-8 text-lg font-semibold text-white shadow-md transition-colors hover:bg-marchio-scuro"
            >
              Trova il tuo fondo
            </Link>
            <Link
              a="/classifica"
              className="inline-flex min-h-14 items-center justify-center rounded-xl max-[380px]:min-h-12 border-2 border-marchio bg-white px-8 text-lg font-semibold text-marchio transition-colors hover:bg-accento-chiaro"
            >
              Guarda la classifica
            </Link>
          </div>
          </div>
          <Illustrazione />
        </div>
        <a
          href="#perche-usarlo"
          className="relative mx-auto mb-4 inline-flex min-h-11 max-[380px]:mb-1 flex-col items-center justify-center px-4 text-sm font-semibold text-marchio lg:hidden"
        >
          Scopri di più
          <ChevronDown aria-hidden="true" className="h-6 w-6 motion-safe:animate-bounce" />
        </a>
      </section>

      <section id="perche-usarlo" aria-label="Perché usarlo" className="scroll-mt-16 border-y border-accento-chiaro bg-gradient-to-r from-white via-sfondo to-white">
        <ul className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          {PUNTI_FORZA.map(({ icona: Icona, titolo, testo }) => (
            <li key={titolo} className="flex gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accento-chiaro text-marchio-scuro" aria-hidden="true">
                <Icona className="h-6 w-6" />
              </span>
              <span>
                <span className="block font-bold text-inchiostro">{titolo}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-inchiostro/80">{testo}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="come-funziona">
        <h2 id="come-funziona" className="text-2xl font-bold text-marchio-scuro sm:text-3xl">
          Come funziona
        </h2>
        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {PASSI.map((passo) => (
            <li key={passo.numero} className="rounded-2xl border border-accento-chiaro bg-white p-6">
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-marchio text-base font-bold text-white">
                {passo.numero}
              </span>
              <h3 className="mt-4 text-lg font-bold text-inchiostro">{passo.titolo}</h3>
              <p className="mt-2 leading-relaxed text-inchiostro/80">{passo.testo}</p>
            </li>
          ))}
        </ol>
        <Link a="/percorso" className="mt-8 inline-flex min-h-12 items-center rounded-xl bg-marchio px-6 font-semibold text-white hover:bg-marchio-scuro">
          Inizia ora: bastano due minuti
        </Link>
      </section>

      <div className="border-y border-accento-chiaro bg-gradient-to-b from-sfondo to-white pt-12 pb-6">
        <Suspense fallback={<div className="h-72" aria-hidden="true" />}>
          <MiglioriFondi />
        </Suspense>
      </div>

      <section aria-labelledby="parla-con-noi" className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-marchio-vivo via-marchio to-marchio-scuro px-6 py-10 text-white sm:px-10">
          <div aria-hidden="true" className="alone-chiaro pointer-events-none absolute -right-20 -top-24 h-80 w-80" />
          <h2 id="parla-con-noi" className="text-balance text-2xl font-bold sm:text-3xl">
            Vuoi guardare la tua situazione con un esperto?
          </h2>
          <p className="mt-3 max-w-2xl text-lg text-white/90">
            Lasciaci i tuoi recapiti: un consulente di Accademia Previdenza ti ricontatta. Non serve registrarsi.
          </p>
          <Link
            a="/contatto?da=%2F"
            className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-white px-6 text-lg font-semibold text-marchio-scuro transition-colors hover:bg-accento-chiaro"
          >
            Parla con un consulente
          </Link>
        </div>
      </section>
    </>
  );
};
