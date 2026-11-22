import React from 'react';
import { Router, useNavigazione } from './router';
import { trovaRotta } from './percorsi';
import { Struttura } from './componenti/Struttura';
import { Home } from './pagine/Home';
import { Elenco } from './pagine/Elenco';
import { Scheda } from './pagine/Scheda';
import { Percorso } from './pagine/Percorso';
import { Risultati } from './pagine/Risultati';
import { Classifica } from './pagine/Classifica';
import { Contatto } from './pagine/Contatto';
import { NonTrovata, Segnaposto } from './pagine/Segnaposto';

type Rotta = { modello: string; pagina: (parametri: Record<string, string>) => React.ReactNode };

/** Elenco delle pagine. Le fasi del piano (docs/PIANO_COMPARATORE_PUBBLICO.md) sostituiscono i segnaposto. */
const ROTTE: readonly Rotta[] = [
  { modello: '/', pagina: () => <Home /> },
  { modello: '/percorso', pagina: () => <Percorso /> },
  { modello: '/risultati', pagina: () => <Risultati /> },
  { modello: '/classifica', pagina: () => <Classifica /> },
  { modello: '/fondi', pagina: () => <Elenco /> },
  { modello: '/fondo/:slug', pagina: (p) => <Scheda slug={p.slug} /> },
  { modello: '/contatto', pagina: () => <Contatto /> },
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
