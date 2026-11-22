import React, { Suspense, lazy } from 'react';
import { Link } from '../router';
import { useTitolo } from '../componenti/Struttura';

const MiglioriFondi = lazy(() => import('../componenti/MiglioriFondi'));

const PASSI = [
  { numero: '1', titolo: 'Rispondi a tre domande', testo: 'Poche scelte semplici per capire che tipo di fondo ti somiglia.' },
  { numero: '2', titolo: 'Confronta costi e rendimenti', testo: 'Vedi i fondi che corrispondono alle tue risposte, con i costi in chiaro.' },
  { numero: '3', titolo: 'Scopri una stima della tua pensione', testo: 'Una simulazione indicativa di quanto potresti accumulare.' },
] as const;

export const Home: React.FC = () => {
  useTitolo();
  return (
    <>
      <section className="bg-sfondo">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <h1 className="max-w-3xl text-balance text-4xl font-extrabold leading-tight tracking-tight text-marchio-scuro sm:text-5xl">
            Trova il fondo pensione adatto a te.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-inchiostro">
            Rispondi a tre domande, confronta costi e rendimenti e scopri una stima della tua pensione.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              a="/percorso"
              className="inline-flex items-center rounded-xl bg-marchio px-7 py-3.5 text-lg font-semibold text-white shadow-sm transition-colors hover:bg-marchio-scuro"
            >
              Inizia
            </Link>
            <Link a="/fondi" className="font-semibold text-marchio underline underline-offset-4 hover:text-marchio-scuro">
              Sfoglia tutti i fondi
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="come-funziona">
        <h2 id="come-funziona" className="text-2xl font-bold text-marchio-scuro">
          Come funziona
        </h2>
        <ol className="mt-6 grid gap-5 md:grid-cols-3">
          {PASSI.map((passo) => (
            <li key={passo.numero} className="rounded-2xl border border-accento-chiaro bg-white p-6">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-marchio text-base font-bold text-white"
              >
                {passo.numero}
              </span>
              <h3 className="mt-4 text-lg font-bold text-inchiostro">{passo.titolo}</h3>
              <p className="mt-2 leading-relaxed text-inchiostro/80">{passo.testo}</p>
            </li>
          ))}
        </ol>
      </section>

      <Suspense fallback={<div className="h-72" aria-hidden="true" />}>
        <MiglioriFondi />
      </Suspense>
    </>
  );
};
