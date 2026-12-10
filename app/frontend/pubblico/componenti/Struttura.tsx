import React, { useEffect, useRef, useState } from 'react';
import { Menu, MessageCircle, X } from 'lucide-react';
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
 * Intestazione fissa in alto.
 * Da computer: logo a sinistra, menu, pulsante "Parla con un consulente" a destra: e l'obiettivo del sito,
 * portare contatti ai consulenti, e porta con se pagina di provenienza e risposte al percorso.
 * Da telefono: menu a sinistra, logo al centro, pulsante a destra. Il menu si apre in una finestra modale
 * (<dialog> nativo): isola la pagina sotto, Esc la chiude e il focus torna al pulsante del menu.
 */
export const Intestazione: React.FC = () => {
  const { percorso, ricerca } = useNavigazione();
  const [aperto, setAperto] = useState(false);
  const finestra = useRef<HTMLDialogElement>(null);
  const suContatto = percorso === '/contatto';
  const contatto = collegamentoContatto(percorso, ricerca);

  // cambiando pagina il menu si chiude
  useEffect(() => setAperto(false), [percorso]);
  useEffect(() => {
    const d = finestra.current;
    if (!d) return;
    if (aperto && !d.open) d.showModal();
    if (!aperto && d.open) d.close();
    // mentre il menu e aperto la pagina sotto non scorre
    document.documentElement.style.overflow = aperto ? 'hidden' : '';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [aperto]);

  const logo = (
    <Link a="/" className="flex shrink-0 items-center" aria-label="Accademia Previdenza, vai alla pagina iniziale">
      <img src="/brand/logo-accprev.webp" alt="" className="h-9 w-auto sm:h-11" />
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-accento-chiaro bg-white/95 backdrop-blur">
      {/* telefono e tablet: menu | logo | pulsante */}
      <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 sm:px-6 lg:hidden">
        <div className="flex justify-start">
          <button
            type="button"
            onClick={() => setAperto(true)}
            aria-haspopup="dialog"
            aria-expanded={aperto}
            aria-controls="menu-telefono"
            aria-label="Apri il menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-accento-chiaro text-marchio-scuro hover:bg-sfondo"
          >
            <Menu aria-hidden="true" className="h-6 w-6" />
          </button>
        </div>
        {logo}
        <div className="flex justify-end">
          {!suContatto ? (
            <Link
              a={contatto}
              aria-label="Parla con un consulente"
              title="Parla con un consulente"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-marchio text-white shadow-sm transition-colors hover:bg-marchio-scuro"
            >
              <MessageCircle aria-hidden="true" className="h-6 w-6" />
            </Link>
          ) : (
            <span className="h-11 w-11" aria-hidden="true" />
          )}
        </div>
      </div>

      {/* computer: logo | menu | pulsante */}
      <div className="mx-auto hidden max-w-6xl items-center justify-between gap-3 px-6 py-2 lg:flex">
        {logo}
        <nav aria-label="Principale">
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
        {!suContatto ? (
          <Link
            a={contatto}
            className="inline-flex min-h-11 items-center rounded-xl bg-marchio px-5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-marchio-scuro"
          >
            Parla con un consulente
          </Link>
        ) : (
          <span className="w-52" aria-hidden="true" />
        )}
      </div>

      <dialog
        id="menu-telefono"
        ref={finestra}
        aria-label="Menu"
        onClose={() => setAperto(false)}
        // un tocco fuori dal pannello (sullo sfondo scuro) chiude il menu
        onClick={(e) => {
          if (e.target === e.currentTarget) setAperto(false);
        }}
        className="menu-modale m-0 h-full max-h-none w-[min(22rem,88vw)] max-w-none border-0 bg-white p-0 text-inchiostro shadow-2xl backdrop:bg-marchio-scuro/40 backdrop:backdrop-blur-sm"
      >
        <div className="flex h-full flex-col bg-gradient-to-b from-white via-white to-sfondo">
          <div className="flex items-center justify-between border-b border-accento-chiaro px-4 py-3">
            <img src="/brand/logo-accprev.webp" alt="Accademia Previdenza" className="h-9 w-auto" />
            <button
              type="button"
              onClick={() => setAperto(false)}
              aria-label="Chiudi il menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-accento-chiaro bg-white text-marchio-scuro hover:bg-sfondo"
            >
              <X aria-hidden="true" className="h-6 w-6" />
            </button>
          </div>
          <nav aria-label="Principale" className="flex-1 px-3 py-4">
            <ul className="space-y-1">
              {VOCI_MENU.map((voce) => (
                <li key={voce.a}>
                  <Link
                    a={voce.a}
                    onClick={() => setAperto(false)}
                    aria-current={eAttiva(percorso, voce.a) ? 'page' : undefined}
                    className={
                      'flex min-h-12 items-center rounded-xl px-4 text-lg font-semibold ' +
                      (eAttiva(percorso, voce.a) ? 'bg-accento-chiaro text-marchio-scuro' : 'bg-white/70 text-inchiostro hover:bg-sfondo')
                    }
                  >
                    {voce.testo}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="border-t border-accento-chiaro bg-sfondo px-4 py-5">
            <Link
              a={contatto}
              onClick={() => setAperto(false)}
              aria-current={suContatto ? 'page' : undefined}
              className="flex min-h-12 w-full items-center justify-center rounded-xl bg-marchio px-4 text-lg font-semibold text-white shadow-sm hover:bg-marchio-scuro"
            >
              Parla con un consulente
            </Link>
            <p className="mt-3 text-center text-sm text-inchiostro/80">Gratuito e senza registrazione</p>
          </div>
        </div>
      </dialog>
    </header>
  );
};

export const PiePagina: React.FC = () => (
  <footer className="mt-16 border-t border-accento-chiaro bg-gradient-to-b from-sfondo to-accento-chiaro/40">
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
