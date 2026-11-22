import React, { useEffect, useRef } from 'react';
import { VERSIONE_PROVA } from '../ambiente';
import { Link, useNavigazione } from '../router';

const NOME_SITO = 'Accademia Previdenza';

/** Imposta il titolo della scheda del browser, nel formato "Pagina | Accademia Previdenza". */
export function useTitolo(titolo?: string): void {
  useEffect(() => {
    document.title = titolo ? `${titolo} | ${NOME_SITO}` : `Comparatore Fondi Pensione | ${NOME_SITO}`;
  }, [titolo]);
}

const VOCI_MENU = [
  { a: '/percorso', testo: 'Trova il tuo fondo' },
  { a: '/classifica', testo: 'Classifica' },
  { a: '/fondi', testo: 'Tutti i fondi' },
  { a: '/contatto', testo: 'Parla con un consulente' },
] as const;

export const Intestazione: React.FC = () => {
  const { percorso } = useNavigazione();
  return (
    <header className="border-b border-accento-chiaro bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link a="/" className="flex items-center gap-3" aria-label="Accademia Previdenza, vai alla pagina iniziale">
          <img src="/brand/logo-accprev.webp" alt="" className="h-10 w-auto sm:h-12" />
        </Link>
        <nav aria-label="Principale">
          <ul className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm font-semibold sm:text-base">
            {VOCI_MENU.map((voce) => {
              const attiva = percorso === voce.a || percorso.startsWith(`${voce.a}/`);
              return (
                <li key={voce.a}>
                  <Link
                    a={voce.a}
                    aria-current={attiva ? 'page' : undefined}
                    className={
                      'inline-flex min-h-11 items-center rounded-lg px-3 transition-colors ' +
                      (attiva ? 'bg-accento-chiaro text-marchio-scuro' : 'text-inchiostro hover:bg-sfondo hover:text-marchio')
                    }
                  >
                    {voce.testo}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
};

export const PiePagina: React.FC = () => (
  <footer className="mt-16 border-t border-accento-chiaro bg-sfondo">
    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-inchiostro/80 sm:px-6 md:flex-row md:items-center md:justify-between">
      <p>
        Dati forniti da{' '}
        <a href="https://www.covip.it" target="_blank" rel="noopener noreferrer" className="font-semibold text-marchio underline underline-offset-2">
          COVIP
        </a>{' '}
        con licenza{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.it" target="_blank" rel="noopener noreferrer" className="font-semibold text-marchio underline underline-offset-2">
          CC BY 4.0
        </a>
        .
      </p>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        <li><Link a="/privacy" className="underline underline-offset-2 hover:text-marchio">Informativa privacy</Link></li>
        <li><Link a="/cookie" className="underline underline-offset-2 hover:text-marchio">Cookie</Link></li>
      </ul>
      <p>© {new Date().getFullYear()} {NOME_SITO}</p>
    </div>
  </footer>
);

/** Cornice comune a tutte le pagine: collegamento "vai al contenuto", intestazione, corpo e piè di pagina. */
export const Struttura: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { percorso } = useNavigazione();
  const primaVolta = useRef(true);
  // al cambio di pagina il focus passa al contenuto: chi usa lo screen reader sente che la pagina e cambiata
  useEffect(() => {
    if (primaVolta.current) {
      primaVolta.current = false;
      return;
    }
    document.getElementById('contenuto')?.focus({ preventScroll: true });
  }, [percorso]);

  return (
  <div className="flex min-h-screen flex-col">
    {VERSIONE_PROVA && (
      <aside aria-label="Avviso: versione di prova" className="bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-950">
        Versione di prova: i contenuti sono in lavorazione e le richieste di contatto non vengono inviate.
      </aside>
    )}
    <a
      href="#contenuto"
      className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-marchio"
    >
      Vai al contenuto
    </a>
    <Intestazione />
    <main id="contenuto" tabIndex={-1} className="flex-1 focus-visible:ring-0">
      {children}
    </main>
    <PiePagina />
  </div>
  );
};
