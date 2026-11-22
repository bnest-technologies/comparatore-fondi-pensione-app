import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/**
 * Router minimo sulla History API: il sito ha poche pagine e nessuna dipendenza in
 * piu. Gli indirizzi sono quelli veri (/percorso, /fondo/<slug>), non con il cancelletto.
 */
type Navigazione = {
  percorso: string;
  /** Parte dell'indirizzo dopo il punto interrogativo, compreso il "?" (o stringa vuota) */
  ricerca: string;
  vai: (indirizzo: string, opzioni?: { sostituisci?: boolean }) => void;
};

const Contesto = createContext<Navigazione | null>(null);

export const Router: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [percorso, setPercorso] = useState(() => window.location.pathname);
  const [ricerca, setRicerca] = useState(() => window.location.search ?? '');

  useEffect(() => {
    const aggiorna = () => { setPercorso(window.location.pathname); setRicerca(window.location.search ?? ''); };
    window.addEventListener('popstate', aggiorna);
    return () => window.removeEventListener('popstate', aggiorna);
  }, []);

  const vai = useCallback<Navigazione['vai']>((indirizzo, opzioni) => {
    const attuale = window.location.pathname + window.location.search;
    if (indirizzo === attuale) return;
    if (opzioni?.sostituisci) window.history.replaceState(null, '', indirizzo);
    else window.history.pushState(null, '', indirizzo);
    setPercorso(window.location.pathname);
    setRicerca(window.location.search ?? '');
    window.scrollTo(0, 0);
  }, []);

  const valore = useMemo(() => ({ percorso, ricerca, vai }), [percorso, ricerca, vai]);
  return <Contesto.Provider value={valore}>{children}</Contesto.Provider>;
};

export function useNavigazione(): Navigazione {
  const ctx = useContext(Contesto);
  if (!ctx) throw new Error('useNavigazione va usato dentro <Router>');
  return ctx;
}

type PropsLink = { a: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>;

/** Link interno: un clic normale non ricarica la pagina, gli altri (nuova scheda, ctrl) restano al browser. */
export const Link: React.FC<PropsLink> = ({ a, onClick, children, ...resto }) => {
  const { vai } = useNavigazione();
  return (
    <a
      {...resto}
      href={a}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (resto.target && resto.target !== '_self') return;
        e.preventDefault();
        vai(a);
      }}
    >
      {children}
    </a>
  );
};
