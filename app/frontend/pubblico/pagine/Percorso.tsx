import React, { useEffect, useRef, useState } from 'react';
import { useNavigazione } from '../router';
import { useTitolo } from '../componenti/Struttura';
import { DOMANDE, SITUAZIONI_CON_CONTRATTO, type Risposte } from '../percorso/domande';
import { ELENCO_CONTRATTI } from '../percorso/motore';
import { risposteDaRicerca, ricercaDaRisposte } from '../percorso/indirizzo';

type Passo = 'situazione' | 'orizzonte' | 'rischio';
const PASSI: readonly Passo[] = ['situazione', 'orizzonte', 'rischio'];

/** Una scelta a scheda, con vero campo radio sotto: usabile da tastiera e da screen reader. */
const Scelta: React.FC<{ nome: string; valore: string; etichetta: string; selezionata: boolean; onSeleziona: () => void }> = ({
  nome,
  valore,
  etichetta,
  selezionata,
  onSeleziona,
}) => (
  <label
    className={
      'flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 text-lg transition-colors focus-within:ring-2 focus-within:ring-marchio focus-within:ring-offset-2 ' +
      (selezionata ? 'border-marchio bg-accento-chiaro font-semibold text-marchio-scuro' : 'border-accento-chiaro bg-white hover:border-marchio hover:bg-sfondo')
    }
  >
    <input type="radio" name={nome} value={valore} checked={selezionata} onChange={onSeleziona} className="h-5 w-5 shrink-0 accent-marchio" />
    <span>{etichetta}</span>
  </label>
);

export const Percorso: React.FC = () => {
  useTitolo('Trova il tuo fondo');
  const { vai, ricerca } = useNavigazione();
  const [risposte, setRisposte] = useState<Risposte>(() => risposteDaRicerca(ricerca));
  const [passo, setPasso] = useState(0);
  const titolo = useRef<HTMLHeadingElement>(null);
  const primaVolta = useRef(true);

  // a ogni cambio di domanda il focus passa al titolo, cosi chi usa uno screen reader sa dove si trova
  useEffect(() => {
    if (primaVolta.current) {
      primaVolta.current = false;
      return;
    }
    titolo.current?.focus();
  }, [passo]);

  const id = PASSI[passo];
  const domanda = DOMANDE[id];
  const scelta = risposte[id];
  const conContratto = id === 'situazione' && risposte.situazione && SITUAZIONI_CON_CONTRATTO.includes(risposte.situazione);

  const avanti = () => {
    if (!scelta) return;
    if (passo < PASSI.length - 1) setPasso(passo + 1);
    else vai(`/risultati${ricercaDaRisposte(risposte)}`);
  };
  const indietro = () => setPasso(Math.max(0, passo - 1));

  return (
    <div className="min-h-full bg-gradient-to-b from-sfondo to-white">
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-sm font-semibold text-marchio" aria-live="polite">
        Domanda {passo + 1} di {PASSI.length}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-accento-chiaro" role="presentation">
        <div className="h-full rounded-full bg-marchio transition-all" style={{ width: `${((passo + 1) / PASSI.length) * 100}%` }} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          avanti();
        }}
        className="mt-8"
      >
        <fieldset>
          <legend className="sr-only">{domanda.testo}</legend>
          <h1 ref={titolo} tabIndex={-1} className="text-balance text-3xl font-extrabold leading-tight text-marchio-scuro focus-visible:ring-0 sm:text-4xl">
            {domanda.testo}
          </h1>
          <div className="mt-6 grid gap-3" role="radiogroup" aria-label={domanda.testo}>
            {domanda.opzioni.map((o) => (
              <Scelta
                key={o.valore}
                nome={id}
                valore={o.valore}
                etichetta={o.etichetta}
                selezionata={scelta === o.valore}
                onSeleziona={() =>
                  setRisposte((r) => ({
                    ...r,
                    [id]: o.valore,
                    // se la situazione non ha contratto collettivo, la risposta sul contratto non vale piu
                    ...(id === 'situazione' && !SITUAZIONI_CON_CONTRATTO.includes(o.valore as never) ? { contratto: undefined } : {}),
                  }))
                }
              />
            ))}
          </div>
        </fieldset>

        {conContratto && (
          <div className="mt-8 rounded-2xl border border-accento-chiaro bg-sfondo p-5">
            <label htmlFor="contratto" className="block text-lg font-bold text-marchio-scuro">
              {DOMANDE.situazione.contratto.testo}
            </label>
            <p id="aiuto-contratto" className="mt-1 text-inchiostro/90">{DOMANDE.situazione.contratto.aiuto}</p>
            <select
              id="contratto"
              aria-describedby="aiuto-contratto"
              value={risposte.contratto ?? ''}
              onChange={(e) => setRisposte((r) => ({ ...r, contratto: e.target.value || undefined }))}
              className="mt-3 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base"
            >
              <option value="">Non lo so o preferisco non indicarlo</option>
              {ELENCO_CONTRATTI.map((c) => (
                <option key={c.id} value={c.id}>{c.etichetta}</option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-10 flex items-center justify-between gap-4">
          {passo > 0 ? (
            <button type="button" onClick={indietro} className="min-h-11 rounded-xl px-4 font-semibold text-marchio underline underline-offset-4">
              ← Indietro
            </button>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={!scelta}
            className="min-h-12 rounded-xl bg-marchio px-8 text-lg font-semibold text-white transition-colors hover:bg-marchio-scuro disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            {passo === PASSI.length - 1 ? 'Vedi i risultati' : 'Avanti'}
          </button>
        </div>
      </form>
    </div>
    </div>
  );
};
