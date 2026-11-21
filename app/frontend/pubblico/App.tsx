import React from 'react';
import { Router, useNavigazione } from './router';
import { trovaRotta } from './percorsi';
import { Struttura } from './componenti/Struttura';
import { Home } from './pagine/Home';
import { Elenco } from './pagine/Elenco';
import { Scheda } from './pagine/Scheda';
import { NonTrovata, Segnaposto } from './pagine/Segnaposto';

type Rotta = { modello: string; pagina: (parametri: Record<string, string>) => React.ReactNode };

/** Elenco delle pagine. Le fasi del piano (docs/PIANO_COMPARATORE_PUBBLICO.md) sostituiscono i segnaposto. */
const ROTTE: readonly Rotta[] = [
  { modello: '/', pagina: () => <Home /> },
  { modello: '/percorso', pagina: () => <Segnaposto titolo="Trova il tuo fondo" /> },
  { modello: '/risultati', pagina: () => <Segnaposto titolo="I tuoi risultati" /> },
  { modello: '/fondi', pagina: () => <Elenco /> },
  { modello: '/fondo/:slug', pagina: (p) => <Scheda slug={p.slug} /> },
  { modello: '/contatto', pagina: () => <Segnaposto titolo="Parla con un consulente" /> },
  { modello: '/privacy', pagina: () => <Segnaposto titolo="Informativa privacy" /> },
  { modello: '/cookie', pagina: () => <Segnaposto titolo="Cookie" /> },
];

const Pagine: React.FC = () => {
  const { percorso } = useNavigazione();
  const trovata = trovaRotta(ROTTE, percorso);
  return <Struttura>{trovata ? trovata.rotta.pagina(trovata.parametri) : <NonTrovata />}</Struttura>;
};

export const App: React.FC = () => (
  <Router>
    <Pagine />
  </Router>
);
