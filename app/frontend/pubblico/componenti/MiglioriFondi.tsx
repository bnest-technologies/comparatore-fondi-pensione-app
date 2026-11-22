import React from 'react';
import { Link } from '../router';
import { Etichetta } from './Etichetta';
import { Voto } from './Voto';
import { SCHEDE } from '../dati/schedaPubblica';
import { FILTRI_INIZIALI, filtra } from '../dati/ricerca';

/**
 * I tre comparti col voto piu alto, per la pagina iniziale. Si carica a parte: porta con se il dataset,
 * che la pagina iniziale non deve aspettare per mostrarsi.
 */
const MiglioriFondi: React.FC = () => {
  const migliori = filtra(SCHEDE, { ...FILTRI_INIZIALI, ordine: 'voto' }).slice(0, 3);
  return (
    <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6" aria-labelledby="migliori">
      <h2 id="migliori" className="text-2xl font-bold text-marchio-scuro">I fondi con il voto più alto</h2>
      <p className="mt-2 max-w-3xl text-inchiostro/90">
        Il voto mette insieme rendimenti e costi di ogni comparto. È una valutazione di Accademia Previdenza, non un consiglio di acquisto.
      </p>
      <ol className="mt-6 grid gap-4 md:grid-cols-3">
        {migliori.map((s, i) => (
          <li key={s.slug}>
            <Link a={`/fondo/${s.slug}`} className="block h-full rounded-2xl border border-accento-chiaro bg-white p-5 transition-colors hover:border-marchio hover:bg-sfondo">
              <span aria-label={`Posizione ${i + 1}`} className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-marchio text-lg font-extrabold text-white">
                {i + 1}°
              </span>
              <span className="mt-3 block text-sm font-semibold text-inchiostro/80">{s.fondo}</span>
              <span className="block text-lg font-bold text-marchio-scuro">{s.comparto}</span>
              <span className="mt-2 flex flex-wrap gap-2">
                <Etichetta tono="verde">{s.categoriaEtichetta}</Etichetta>
                {s.tipo === 'FPN' && <Etichetta>Fondo di categoria</Etichetta>}
              </span>
              <span className="mt-3 block"><Voto voto={s.voto} compatto /></span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="mt-5">
        <Link a="/classifica" className="inline-flex min-h-11 items-center font-semibold text-marchio underline underline-offset-4">
          Guarda tutta la classifica
        </Link>
      </p>
    </section>
  );
};

export default MiglioriFondi;
