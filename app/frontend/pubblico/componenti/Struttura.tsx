import React, { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { VERSIONE_PROVA } from '../ambiente';
import { Link, useNavigazione } from '../router';
import { collegamentoContatto } from '../contatto/collegamento';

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
] as const;

const eAttiva = (percorso: string, a: string) => percorso === a || percorso.startsWith(`${a}/`);

/**
 * Intestazione fissa in alto. Da computer: logo, menu e il pulsante "Parla con un consulente", che e
 * l'obiettivo del sito (portare contatti ai consulenti). Da telefono: logo, pulsante e menu a scomparsa,
 * in una sola riga. Il pulsante porta con se pagina di provenienza e risposte al percorso.
 */
export const Intestazione: React.FC = () => {
  const { percorso, ricerca } = useNavigazione();
  const [aperto, setAperto] = useState(false);
  const bottoneMenu = useRef<HTMLButtonElement>(null);
  const suContatto = percorso === '/contatto';

  // il menu si chiude quando si cambia pagina e con il tasto Esc
  useEffect(() => setAperto(false), [percorso]);
  useEffect(() => {
    if (!aperto) return;
    const tasto = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAperto(false);
        bottoneMenu.current?.focus();
      }
    };
    window.addEventListener('keydown', tasto);
    return () => window.removeEventListener('keydown', tasto);
  }, [aperto]);

  return (
    <header className="sticky top-0 z-40 border-b border-accento-chiaro bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <Link a="/" className="flex shrink-0 items-center" aria-label="Accademia Previdenza, vai alla pagina iniziale">
          <img src="/brand/logo-accprev.webp" alt="" className="h-9 w-auto sm:h-11" />
        </Link>

        <nav aria-label="Principale" className="hidden lg:block">
          <ul className="flex items-center gap-1 text-base font-semibold">
            {VOCI_MENU.map((voce) => (
              <li key={voce.a}>
                <Link
                  a={voce.a}
                  aria-current={eAttiva(percorso, voce.a) ? 'page' : undefined}
                  className={
                    'inline-flex min-h-11 items-center rounded-lg px-3 transition-colors ' +
                    (eAttiva(percorso, voce.a) ? 'bg-accento-chiaro text-marchio-scuro' : 'text-inchiostro hover:bg-sfondo hover:text-marchio')
                  }
                >
                  {voce.testo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          {!suContatto && (
            <Link
              a={collegamentoContatto(percorso, ricerca)}
              aria-label="Parla con un consulente"
              className="inline-flex min-h-11 items-center rounded-xl bg-marchio px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-marchio-scuro sm:px-5 sm:text-base"
            >
              <span className="sm:hidden">Consulente</span>
              <span className="hidden sm:inline">Parla con un consulente</span>
            </Link>
          )}
          <button
            ref={bottoneMenu}
            type="button"
            onClick={() => setAperto((a) => !a)}
            aria-expanded={aperto}
            aria-controls="menu-telefono"
            aria-label={aperto ? 'Chiudi il menu' : 'Apri il menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-accento-chiaro text-marchio-scuro hover:bg-sfondo lg:hidden"
          >
            {aperto ? <X aria-hidden="true" className="h-6 w-6" /> : <Menu aria-hidden="true" className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {aperto && (
        <nav id="menu-telefono" aria-label="Principale" className="border-t border-accento-chiaro bg-white lg:hidden">
          <ul className="mx-auto max-w-6xl px-4 py-2 sm:px-6">
            {[...VOCI_MENU, { a: '/contatto', testo: 'Parla con un consulente' } as const].map((voce) => (
              <li key={voce.a}>
                <Link
                  a={voce.a === '/contatto' ? collegamentoContatto(percorso, ricerca) : voce.a}
                  aria-current={eAttiva(percorso, voce.a) ? 'page' : undefined}
                  className={
                    'flex min-h-12 items-center rounded-lg px-3 text-lg font-semibold ' +
                    (eAttiva(percorso, voce.a) ? 'bg-accento-chiaro text-marchio-scuro' : 'text-inchiostro hover:bg-sfondo')
                  }
                >
                  {voce.testo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
};

export const PiePagina: React.FC = () => (
  <footer className="mt-16 border-t border-accento-chiaro bg-sfondo">
    <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-inchiostro/80 sm:px-6 md:flex-row md:items-center md:justify-between">
      <p>
        Fonte dei dati:{' '}
        <a href="https://www.covip.it" target="_blank" rel="noopener noreferrer" className="font-semibold text-marchio underline underline-offset-2">
          COVIP
        </a>
        , con licenza{' '}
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
        <aside aria-label="Avviso: versione di prova" className="bg-amber-100 px-4 py-1.5 text-center text-xs font-semibold text-amber-950 sm:text-sm">
          Versione di prova · i contatti non vengono inviati
        </aside>
      )}
      <a
        href="#contenuto"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-marchio"
      >
        Vai al contenuto
      </a>
      <Intestazione />
      <main id="contenuto" tabIndex={-1} className="flex-1 scroll-mt-20 focus-visible:ring-0">
        {children}
      </main>
      <PiePagina />
    </div>
  );
};
