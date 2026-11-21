/**
 * Corrispondenza tra gli indirizzi del sito e le pagine. Logica pura, senza React,
 * cosi si prova con un test normale.
 *
 *   abbina('/fondo/:slug', '/fondo/fpn-1-crescita')  ->  { slug: 'fpn-1-crescita' }
 */
export type Parametri = Record<string, string>;

const senzaBarraFinale = (s: string): string => s.replace(/\/+$/, '') || '/';

export function abbina(modello: string, percorso: string): Parametri | null {
  const m = senzaBarraFinale(modello).split('/');
  const p = senzaBarraFinale(percorso).split('/');
  if (m.length !== p.length) return null;

  const parametri: Parametri = {};
  for (let i = 0; i < m.length; i++) {
    if (m[i].startsWith(':')) {
      if (!p[i]) return null;
      try {
        parametri[m[i].slice(1)] = decodeURIComponent(p[i]);
      } catch {
        return null; // codifica malformata nell'indirizzo
      }
    } else if (m[i] !== p[i]) {
      return null;
    }
  }
  return parametri;
}

export function trovaRotta<T extends { modello: string }>(
  rotte: readonly T[],
  percorso: string,
): { rotta: T; parametri: Parametri } | null {
  for (const rotta of rotte) {
    const parametri = abbina(rotta.modello, percorso);
    if (parametri) return { rotta, parametri };
  }
  return null;
}
