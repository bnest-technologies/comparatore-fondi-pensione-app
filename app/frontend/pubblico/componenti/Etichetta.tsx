import React from 'react';

type Tono = 'neutro' | 'verde' | 'avviso';

const STILE: Record<Tono, string> = {
  neutro: 'bg-sfondo text-inchiostro border-accento-chiaro',
  verde: 'bg-accento-chiaro text-marchio-scuro border-accento/40',
  avviso: 'bg-amber-50 text-amber-900 border-amber-300',
};

/** Piccola etichetta per tipo, categoria o stato di un comparto. */
export const Etichetta: React.FC<{ tono?: Tono; children: React.ReactNode }> = ({ tono = 'neutro', children }) => (
  <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${STILE[tono]}`}>{children}</span>
);
