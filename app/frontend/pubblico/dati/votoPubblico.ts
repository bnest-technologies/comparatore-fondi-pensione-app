/**
 * Scala di lettura del voto per il pubblico.
 *
 * Il voto proprietario (rendimenti meno costi) e per natura severo: la mediana dei comparti e 0,9 su 10,
 * il 62% sta sotto il 2 e solo 4 superano l'8. Per un risparmiatore non esperto "0,9 su 10" suona come
 * una bocciatura anche per un fondo nella norma. Il cliente ha chiesto una scala piu ammortizzata, che
 * riduca gli estremi soprattutto al ribasso (meeting e conversazione del 22/11/2026).
 *
 * La trasformazione e **monotona e continua**: non cambia mai l'ordine dei comparti, quindi classifiche
 * e confronti restano identici. Cambia solo come si legge il numero. In alto resta com'e (da 8 in su,
 * il voto e quello vero); in basso si comprime: nessun comparto scende sotto il 2.
 *
 * I nodi sono ancorati alle fasce del voto (A da 8, B da 5, C da 2, D da 0, E sotto 0): una fascia
 * resta riconoscibile, solo piu in alto. Per cambiare la scala si ritoccano i valori qui sotto.
 * Il voto grezzo, quello dei consulenti, resta disponibile in `punteggioGrezzo`.
 */
export const NODI_VOTO: ReadonlyArray<readonly [grezzo: number, pubblico: number]> = [
  [-5, 2.0],
  [0, 3.0],
  [2, 4.0],
  [5, 6.0],
  [8, 8.0],
  [10, 10.0],
];

/** Voto grezzo -> voto per il pubblico, con un decimale. Assente o non numerico -> null. */
export function votoPubblico(grezzo: number | null | undefined): number | null {
  if (grezzo === null || grezzo === undefined || !Number.isFinite(grezzo)) return null;
  const primo = NODI_VOTO[0];
  const ultimo = NODI_VOTO[NODI_VOTO.length - 1];
  const x = Math.min(ultimo[0], Math.max(primo[0], grezzo));
  for (let i = 1; i < NODI_VOTO.length; i++) {
    const [x0, y0] = NODI_VOTO[i - 1];
    const [x1, y1] = NODI_VOTO[i];
    if (x <= x1) return Math.round((y0 + ((x - x0) / (x1 - x0)) * (y1 - y0)) * 10) / 10;
  }
  return ultimo[1];
}
