import React, { useMemo, useState } from 'react';
import type { FundCategory, FundType } from '../../types';
import { Link, useNavigazione } from '../router';
import { useTitolo } from '../componenti/Struttura';
import { Etichetta } from '../componenti/Etichetta';
import { Voto } from '../componenti/Voto';
import { ETICHETTE_TIPO, SCHEDE } from '../dati/schedaPubblica';
import { FILTRI_INIZIALI, filtra, type Filtri, type Ordine } from '../dati/ricerca';
import { percentuale } from '../dati/formati';
import { CATEGORY_MAP } from '../../constants';

const PER_PAGINA = 30;

const CAMPO =
  'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-inchiostro focus-visible:border-marchio';

export const Elenco: React.FC = () => {
  useTitolo('Tutti i fondi');
  const { ricerca } = useNavigazione();
  const [filtri, setFiltri] = useState<Filtri>(() => ({ ...FILTRI_INIZIALI, testo: new URLSearchParams(ricerca).get('q') ?? '' }));
  const [visibili, setVisibili] = useState(PER_PAGINA);
  const [filtriAperti, setFiltriAperti] = useState(false);

  const risultati = useMemo(() => filtra(SCHEDE, filtri), [filtri]);
  const cambia = (parziale: Partial<Filtri>) => {
    setFiltri((f) => ({ ...f, ...parziale }));
    setVisibili(PER_PAGINA);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold text-marchio-scuro sm:text-4xl">Tutti i fondi</h1>
      <p className="mt-3 max-w-2xl text-lg text-inchiostro">
        Cerca tra i fondi pensione e i loro comparti. Apri una scheda per vedere costi, rendimenti e composizione.
      </p>

      <form
        role="search"
        aria-label="Cerca e filtra i fondi"
        onSubmit={(e) => e.preventDefault()}
        className="mt-6 grid gap-4 rounded-2xl border border-accento-chiaro bg-sfondo p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="sm:col-span-2 lg:col-span-4">
          <span className="text-sm font-semibold">Cerca per nome del fondo, del comparto o della società</span>
          <input
            type="search"
            value={filtri.testo}
            onChange={(e) => cambia({ testo: e.target.value })}
            className={CAMPO}
            placeholder="Per esempio: Cometa, azionario, Allianz"
            autoComplete="off"
          />
        </label>
        <button
          type="button"
          onClick={() => setFiltriAperti((a) => !a)}
          aria-expanded={filtriAperti}
          aria-controls="filtri-elenco"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-marchio bg-white px-4 font-semibold text-marchio sm:col-span-2 md:hidden"
        >
          {filtriAperti ? 'Nascondi filtri e ordinamento' : 'Filtri e ordinamento'}
        </button>
        <div id="filtri-elenco" className={`${filtriAperti ? 'grid' : 'hidden'} gap-4 sm:col-span-2 sm:grid-cols-2 md:grid lg:col-span-4 lg:grid-cols-4`}>
        <label>
          <span className="text-sm font-semibold">Tipo di fondo</span>
          <select value={filtri.tipo} onChange={(e) => cambia({ tipo: e.target.value as FundType | 'tutti' })} className={CAMPO}>
            <option value="tutti">Tutti</option>
            {(Object.keys(ETICHETTE_TIPO) as FundType[]).map((t) => (
              <option key={t} value={t}>{ETICHETTE_TIPO[t]}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="text-sm font-semibold">Categoria</span>
          <select value={filtri.categoria} onChange={(e) => cambia({ categoria: e.target.value as FundCategory | 'tutte' })} className={CAMPO}>
            <option value="tutte">Tutte</option>
            {(Object.keys(CATEGORY_MAP) as FundCategory[]).map((c) => (
              <option key={c} value={c}>{CATEGORY_MAP[c]}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="text-sm font-semibold">Ordina per</span>
          <select value={filtri.ordine} onChange={(e) => cambia({ ordine: e.target.value as Ordine })} className={CAMPO}>
            <option value="nome">Nome</option>
            <option value="voto">Voto più alto</option>
            <option value="costo">Costo più basso (a 10 anni)</option>
            <option value="rendimento">Rendimento più alto (10 anni)</option>
          </select>
        </label>
        <label className="flex min-h-11 items-end gap-3 pb-2">
          <input
            type="checkbox"
            checked={filtri.includiChiusi}
            onChange={(e) => cambia({ includiChiusi: e.target.checked })}
            className="h-5 w-5 rounded border-slate-400 accent-marchio"
          />
          <span className="text-sm font-semibold">Mostra anche i comparti chiusi ai nuovi iscritti</span>
        </label>
        </div>
      </form>

      <p className="mt-6 text-base font-semibold" role="status" aria-live="polite">
        {risultati.length === 0 ? 'Nessun comparto corrisponde alla ricerca.' : `${risultati.length} comparti trovati`}
      </p>

      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {risultati.slice(0, visibili).map((s) => (
          <li key={s.slug}>
            <Link
              a={`/fondo/${s.slug}`}
              className="block h-full rounded-2xl border border-accento-chiaro bg-white p-5 transition-colors hover:border-marchio hover:bg-sfondo"
            >
              <span className="block text-sm font-semibold text-inchiostro/80">{s.fondo}</span>
              <span className="mt-1 block text-lg font-bold text-marchio-scuro">{s.comparto}</span>
              <span className="mt-3 flex flex-wrap gap-2">
                <Etichetta>{s.tipo}</Etichetta>
                <Etichetta tono="verde">{s.categoriaEtichetta}</Etichetta>
                {s.chiusoNuoviAderenti && <Etichetta tono="avviso">Chiuso ai nuovi iscritti</Etichetta>}
              </span>
              <span className="mt-4 block"><Voto voto={s.voto} compatto /></span>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-inchiostro/80">Costo a 10 anni</dt>
                  <dd className="text-base font-bold tabular-nums">{percentuale(s.isc.a10)}</dd>
                </div>
                <div>
                  <dt className="text-inchiostro/80">Rendimento medio, 10 anni</dt>
                  <dd className="text-base font-bold tabular-nums">{percentuale(s.rendimenti.a10)}</dd>
                </div>
              </dl>
            </Link>
          </li>
        ))}
      </ul>

      {visibili < risultati.length && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setVisibili((v) => v + PER_PAGINA)}
            className="min-h-11 rounded-xl border-2 border-marchio px-6 font-semibold text-marchio transition-colors hover:bg-marchio hover:text-white"
          >
            Mostra altri ({risultati.length - visibili})
          </button>
        </div>
      )}
    </div>
  );
};
