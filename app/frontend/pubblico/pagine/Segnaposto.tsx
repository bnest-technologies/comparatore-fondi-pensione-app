import React from 'react';
import { Link } from '../router';
import { useTitolo } from '../componenti/Struttura';

/** Pagine ancora da costruire: servono solo finche le fasi del piano non le sostituiscono. */
export const Segnaposto: React.FC<{ titolo: string }> = ({ titolo }) => {
  useTitolo(titolo);
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-extrabold text-marchio-scuro">{titolo}</h1>
      <p className="mt-4 text-lg text-inchiostro">Questa sezione è in costruzione.</p>
      <Link a="/" className="mt-6 inline-block font-semibold text-marchio underline underline-offset-4">
        Torna alla pagina iniziale
      </Link>
    </div>
  );
};

export const NonTrovata: React.FC = () => {
  useTitolo('Pagina non trovata');
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-extrabold text-marchio-scuro">Pagina non trovata</h1>
      <p className="mt-4 text-lg text-inchiostro">L'indirizzo che hai aperto non esiste o è cambiato.</p>
      <Link a="/" className="mt-6 inline-block font-semibold text-marchio underline underline-offset-4">
        Torna alla pagina iniziale
      </Link>
    </div>
  );
};
