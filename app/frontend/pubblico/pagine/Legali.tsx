import React from 'react';
import { Link } from '../router';
import { useTitolo } from '../componenti/Struttura';

/**
 * Pagine legali provvisorie. Informativa privacy, cookie policy e avvertenze sono testi legali che il
 * cliente fornisce (contratto art. 3): qui c'e solo il posto in cui andranno, dichiarato come tale.
 */
const Provvisoria: React.FC<{ titolo: string; testo: string }> = ({ titolo, testo }) => {
  useTitolo(titolo);
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-extrabold text-marchio-scuro">{titolo}</h1>
      <p role="note" className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-lg text-amber-950">{testo}</p>
      <Link a="/" className="mt-6 inline-flex min-h-11 items-center font-semibold text-marchio underline underline-offset-4">
        Torna alla pagina iniziale
      </Link>
    </div>
  );
};

export const Privacy: React.FC = () => (
  <Provvisoria
    titolo="Informativa privacy"
    testo="Questa pagina riporterà l'informativa sul trattamento dei dati personali di Accademia Previdenza. Il testo è in preparazione e sarà pubblicato prima della messa online del sito."
  />
);

export const Cookie: React.FC = () => (
  <Provvisoria
    titolo="Cookie"
    testo="Questa pagina riporterà la cookie policy di Accademia Previdenza. Il testo è in preparazione e sarà pubblicato prima della messa online del sito."
  />
);
