import React, { Suspense, lazy } from 'react';
import { Router, useNavigazione } from './router';
import { trovaRotta } from './percorsi';
import { Struttura } from './componenti/Struttura';
import { Home } from './pagine/Home';
import { NonTrovata } from './pagine/Segnaposto';

/**
 * Le pagine si caricano a parte, quando servono: chi apre la pagina iniziale non scarica il dataset
 * dei 489 comparti ne il codice delle altre schermate.
 */
const pagina = <K extends string>(carica: () => Promise<Record<K, React.ComponentType<any>>>, nome: K) =>
  lazy(() => carica().then((m) => ({ default: m[nome] })));

const Percorso = pagina(() => import('./pagine/Percorso'), 'Percorso');
const Risultati = pagina(() => import('./pagine/Risultati'), 'Risultati');
const Classifica = pagina(() => import('./pagine/Classifica'), 'Classifica');
const Elenco = pagina(() => import('./pagine/Elenco'), 'Elenco');
const Scheda = pagina(() => import('./pagine/Scheda'), 'Scheda');
const Contatto = pagina(() => import('./pagine/Contatto'), 'Contatto');
const Privacy = pagina(() => import('./pagine/Legali'), 'Privacy');
const Cookie = pagina(() => import('./pagine/Legali'), 'Cookie');

type Rotta = { modello: string; pagina: (parametri: Record<string, string>) => React.ReactNode };

const ROTTE: readonly Rotta[] = [
  { modello: '/', pagina: () => <Home /> },
  { modello: '/percorso', pagina: () => <Percorso /> },
  { modello: '/risultati', pagina: () => <Risultati /> },
  { modello: '/classifica', pagina: () => <Classifica /> },
  { modello: '/fondi', pagina: () => <Elenco /> },
  { modello: '/fondo/:slug', pagina: (p) => <Scheda slug={p.slug} /> },
  { modello: '/contatto', pagina: () => <Contatto /> },
  { modello: '/privacy', pagina: () => <Privacy /> },
  { modello: '/cookie', pagina: () => <Cookie /> },
];

const Attesa: React.FC = () => (
  <div role="status" className="mx-auto max-w-3xl px-4 py-16 text-lg text-inchiostro/80 sm:px-6">
    Caricamento…
  </div>
);

/** Se un pezzo del sito non si carica (rete caduta, nuova versione online) si dice cosa fare, invece di una pagina bianca. */
class ErroreDiCaricamento extends React.Component<{ children: React.ReactNode }, { errore: boolean }> {
  declare props: { children: React.ReactNode };
  state = { errore: false };
  static getDerivedStateFromError() {
    return { errore: true };
  }
  render() {
    if (!this.state.errore) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-extrabold text-marchio-scuro">Qualcosa non ha funzionato</h1>
        <p className="mt-4 text-lg">Non siamo riusciti a caricare la pagina. Controlla la connessione e riprova.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-6 min-h-11 rounded-xl bg-marchio px-6 font-semibold text-white hover:bg-marchio-scuro">
          Ricarica la pagina
        </button>
      </div>
    );
  }
}

const Pagine: React.FC = () => {
  const { percorso } = useNavigazione();
  const trovata = trovaRotta(ROTTE, percorso);
  return (
    <Struttura>
      <ErroreDiCaricamento key={percorso}>
        <Suspense fallback={<Attesa />}>{trovata ? trovata.rotta.pagina(trovata.parametri) : <NonTrovata />}</Suspense>
      </ErroreDiCaricamento>
    </Struttura>
  );
};

export const App: React.FC = () => (
  <Router>
    <Pagine />
  </Router>
);
