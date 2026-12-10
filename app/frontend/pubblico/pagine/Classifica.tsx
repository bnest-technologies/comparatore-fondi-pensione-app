import React, { useMemo, useState } from 'react';
import type { FundCategory, FundType } from '../../types';
import { CATEGORY_MAP } from '../../constants';
import { Link } from '../router';
import { useTitolo } from '../componenti/Struttura';
import { Etichetta } from '../componenti/Etichetta';
import { Voto } from '../componenti/Voto';
import { ETICHETTE_TIPO, SCHEDE, type SchedaPubblica } from '../dati/schedaPubblica';
import { FILTRI_INIZIALI, filtra, type Ordine } from '../dati/ricerca';
import { percentuale } from '../dati/formati';

type Metrica = Extract<Ordine, 'voto' | 'recente' | 'rendimento' | 'costo'>;

const METRICHE: Record<Metrica, { etichetta: string; valore: (s: SchedaPubblica) => string; nome: string }> = {
  voto: { etichetta: 'Voto di Accademia Previdenza', nome: 'Voto', valore: (s) => (s.voto.punteggio === null ? 'Non disponibile' : `${Math.max(0, Math.min(10, s.voto.punteggio)).toFixed(1).replace('.', ',')} su 10`) },
  recente: { etichetta: 'Rendimento dell\'ultimo anno', nome: 'Ultimo anno', valore: (s) => percentuale(s.rendimenti.a1) },
  rendimento: { etichetta: 'Rendimento medio degli ultimi 10 anni', nome: '10 anni', valore: (s) => percentuale(s.rendimenti.a10) },
  costo: { etichetta: 'Costo più basso (a 10 anni)', nome: 'Costo a 10 anni', valore: (s) => percentuale(s.isc.a10) },
};

const CAMPO = 'mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-inchiostro';
const QUANTI = 20;

export const Classifica: React.FC = () => {
  useTitolo('La classifica dei fondi');
  const [metrica, setMetrica] = useState<Metrica>('voto');
  const [tipo, setTipo] = useState<FundType | 'tutti'>('tutti');
  const [categoria, setCategoria] = useState<FundCategory | 'tutte'>('tutte');
  const [filtriAperti, setFiltriAperti] = useState(false);

  const classifica = useMemo(() => {
    const ordinati = filtra(SCHEDE, { ...FILTRI_INIZIALI, ordine: metrica, tipo, categoria });
    // in classifica entra solo chi ha il dato su cui si ordina
    const conDato = ordinati.filter((s) => {
      if (metrica === 'voto') return s.voto.punteggio !== null;
      if (metrica === 'recente') return s.rendimenti.a1 !== null;
      if (metrica === 'rendimento') return s.rendimenti.a10 !== null;
      return s.isc.a10 !== null;
    });
    return conDato.slice(0, QUANTI);
  }, [metrica, tipo, categoria]);

  const m = METRICHE[metrica];
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-balance text-3xl font-extrabold leading-tight text-marchio-scuro sm:text-4xl">La classifica dei fondi pensione</h1>
      <p className="mt-4 max-w-3xl text-lg text-inchiostro">
        I comparti che ottengono i valori migliori, secondo il criterio che scegli. I fondi chiusi ai nuovi iscritti non compaiono.
      </p>

      <form role="search" aria-label="Scegli la classifica" onSubmit={(e) => e.preventDefault()}
        className="mt-6 grid gap-4 rounded-2xl border border-accento-chiaro bg-sfondo p-4 sm:grid-cols-3">
        <label>
          <span className="text-sm font-semibold">Ordina per</span>
          <select value={metrica} onChange={(e) => setMetrica(e.target.value as Metrica)} className={CAMPO}>
            {(Object.keys(METRICHE) as Metrica[]).map((k) => <option key={k} value={k}>{METRICHE[k].etichetta}</option>)}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setFiltriAperti((a) => !a)}
          aria-expanded={filtriAperti}
          aria-controls="filtri-classifica"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-marchio bg-white px-4 font-semibold text-marchio sm:hidden"
        >
          {filtriAperti ? 'Nascondi i filtri' : 'Filtra per tipo e categoria'}
        </button>
        <div id="filtri-classifica" className={`${filtriAperti ? 'grid' : 'hidden'} gap-4 sm:col-span-2 sm:grid sm:grid-cols-2`}>
        <label>
          <span className="text-sm font-semibold">Tipo di fondo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as FundType | 'tutti')} className={CAMPO}>
            <option value="tutti">Tutti</option>
            {(Object.keys(ETICHETTE_TIPO) as FundType[]).map((t) => <option key={t} value={t}>{ETICHETTE_TIPO[t]}</option>)}
          </select>
        </label>
        <label>
          <span className="text-sm font-semibold">Categoria</span>
          <select value={categoria} onChange={(e) => setCategoria(e.target.value as FundCategory | 'tutte')} className={CAMPO}>
            <option value="tutte">Tutte</option>
            {(Object.keys(CATEGORY_MAP) as FundCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_MAP[c]}</option>)}
          </select>
        </label>
        </div>
      </form>

      <p className="mt-6 font-semibold" role="status" aria-live="polite">
        {classifica.length === 0 ? 'Nessun comparto con questi criteri.' : `I primi ${classifica.length} per: ${m.etichetta.toLowerCase()}`}
      </p>

      <ol className="mt-4 grid gap-3">
        {classifica.map((s, i) => (
          <li key={s.slug}>
            <Link a={`/fondo/${s.slug}`} className="flex items-center gap-4 rounded-2xl border border-accento-chiaro bg-white p-4 transition-colors hover:border-marchio hover:bg-sfondo">
              <span aria-label={`Posizione ${i + 1}`} className={'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-extrabold ' + (i < 3 ? 'bg-marchio text-white' : 'bg-accento-chiaro text-marchio-scuro')}>
                {i + 1}°
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-inchiostro/80">{s.fondo}</span>
                <span className="block text-lg font-bold text-marchio-scuro">{s.comparto}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2">
                  <Etichetta tono="verde">{s.categoriaEtichetta}</Etichetta>
                  {s.tipo === 'FPN' && <Etichetta>Fondo di categoria</Etichetta>}
                  {metrica !== 'voto' && <Voto voto={s.voto} compatto />}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-xs text-inchiostro/80">{m.nome}</span>
                <span className="block text-lg font-extrabold tabular-nums">{m.valore(s)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <p className="mt-6 text-sm text-inchiostro/80">
        Il voto è una valutazione proprietaria di Accademia Previdenza e non un consiglio di acquisto. I rendimenti passati non sono indicativi di
        quelli futuri. I fondi di categoria sono riservati ai lavoratori del settore.
      </p>
    </div>
  );
};
