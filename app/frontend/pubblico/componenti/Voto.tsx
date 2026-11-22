import React from 'react';
import type { SchedaPubblica } from '../dati/schedaPubblica';
import { votoTesto } from '../dati/formati';

/**
 * Voto proprietario di Accademia Previdenza, a stelle e con il punteggio da 0 a 10.
 * Le stelle sono a mezzi punti: ogni punto di punteggio vale mezza stella.
 */
const Stella: React.FC<{ riempimento: 0 | 0.5 | 1 }> = ({ riempimento }) => (
  <span className="relative inline-block text-current" aria-hidden="true">
    <span className="text-slate-300">★</span>
    <span className="absolute inset-0 overflow-hidden text-amber-500" style={{ width: `${riempimento * 100}%` }}>★</span>
  </span>
);

export const Voto: React.FC<{ voto: SchedaPubblica['voto']; compatto?: boolean }> = ({ voto, compatto = false }) => {
  if (voto.punteggio === null || voto.stelle === null) {
    return <span className="text-sm text-inchiostro/80">Voto non disponibile</span>;
  }
  const stelle = voto.stelle;
  const etichetta = `Voto ${votoTesto(voto.punteggio)}, ${String(stelle).replace('.', ',')} stelle su 5`;
  return (
    <span role="img" aria-label={etichetta} className="inline-flex items-center gap-2">
      <span className={compatto ? 'text-lg leading-none' : 'text-2xl leading-none'}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Stella key={i} riempimento={stelle >= i + 1 ? 1 : stelle >= i + 0.5 ? 0.5 : 0} />
        ))}
      </span>
      <span className={compatto ? 'text-sm font-bold tabular-nums' : 'text-lg font-bold tabular-nums'} aria-hidden="true">
        {votoTesto(voto.punteggio)}
      </span>
    </span>
  );
};
