import React from 'react';
import { Link } from '../router';
import { useTitolo } from '../componenti/Struttura';
import { Etichetta } from '../componenti/Etichetta';
import { Voto } from '../componenti/Voto';
import { schedaPerSlug, type SchedaPubblica } from '../dati/schedaPubblica';
import { percentuale, testoOnd, urlEsterno } from '../dati/formati';
import { NonTrovata } from './Segnaposto';

const COSTI_DETTAGLIO: ReadonlyArray<readonly [keyof SchedaPubblica['costiDettaglio'], string]> = [
  ['adesione', 'Costo di adesione'],
  ['annuiGestione', 'Costi annui di gestione'],
  ['gestioneFinanziaria', 'Costi di gestione finanziaria'],
  ['anticipazione', 'Anticipazione'],
  ['trasferimento', 'Trasferimento ad altro fondo'],
  ['riscatto', 'Riscatto'],
  ['riallocazionePosizione', 'Riallocazione della posizione'],
  ['riallocazioneFlussoContributivo', 'Riallocazione dei versamenti futuri'],
  ['erogazione', 'Erogazione della rendita'],
];

const Sezione: React.FC<{ id: string; titolo: string; children: React.ReactNode }> = ({ id, titolo, children }) => (
  <section aria-labelledby={id} className="mt-10">
    <h2 id={id} className="text-xl font-bold text-marchio-scuro">
      {titolo}
    </h2>
    {children}
  </section>
);

/** Tabella a due colonne (periodo, valore), con didascalia per chi usa uno screen reader. */
const TabellaValori: React.FC<{ didascalia: string; righe: ReadonlyArray<readonly [string, string]>; intestazioni: readonly [string, string] }> = ({
  didascalia,
  righe,
  intestazioni,
}) => (
  // su schermi molto stretti la tabella scorre: deve essere raggiungibile anche da tastiera
  <div tabIndex={0} role="region" aria-label={didascalia} className="mt-4 overflow-x-auto rounded-xl border border-accento-chiaro">
    <table className="w-full min-w-[18rem] text-left">
      <caption className="sr-only">{didascalia}</caption>
      <thead className="bg-sfondo text-sm text-inchiostro">
        <tr>
          <th scope="col" className="px-4 py-3 font-semibold">{intestazioni[0]}</th>
          <th scope="col" className="px-4 py-3 text-right font-semibold">{intestazioni[1]}</th>
        </tr>
      </thead>
      <tbody>
        {righe.map(([periodo, valore]) => (
          <tr key={periodo} className="border-t border-accento-chiaro">
            <th scope="row" className="px-4 py-3 font-medium">{periodo}</th>
            <td className="px-4 py-3 text-right font-semibold tabular-nums">{valore}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const ContenutoScheda: React.FC<{ scheda: SchedaPubblica }> = ({ scheda }) => {
  const sito = urlEsterno(scheda.sitoWeb);
  const nota = urlEsterno(scheda.notaInformativaUrl);

  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <nav aria-label="Percorso di navigazione" className="text-sm">
        <Link a="/fondi" className="font-semibold text-marchio underline underline-offset-4">
          ← Tutti i fondi
        </Link>
      </nav>

      <header className="mt-5">
        <p className="text-base font-semibold text-inchiostro/80">{scheda.fondo}</p>
        <h1 className="mt-1 text-balance text-3xl font-extrabold leading-tight text-marchio-scuro sm:text-4xl">{scheda.comparto}</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <Etichetta>{scheda.tipoEtichetta}</Etichetta>
          <Etichetta tono="verde">{scheda.categoriaEtichetta}</Etichetta>
          {scheda.garanzia === true && <Etichetta>Prevede una garanzia</Etichetta>}
          {scheda.chiusoNuoviAderenti && <Etichetta tono="avviso">Chiuso ai nuovi iscritti</Etichetta>}
        </div>
        {scheda.societa && scheda.societa !== scheda.fondo && <p className="mt-3 text-inchiostro/80">Società: {scheda.societa}</p>}
      </header>

      {scheda.chiusoNuoviAderenti && (
        <div role="note" className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <p className="font-semibold">Questo comparto è chiuso ai nuovi iscritti.</p>
          <p className="mt-1">Puoi consultarne la scheda, ma non è possibile aderire.</p>
        </div>
      )}

      {scheda.contrattoRiferimento && (
        <div role="note" className="mt-6 rounded-xl border border-accento-chiaro bg-sfondo p-4">
          <p className="font-semibold text-marchio-scuro">Fondo di categoria</p>
          <p className="mt-1">
            Riservato ai lavoratori del settore: <span className="font-semibold">{scheda.contrattoRiferimento}</span>.
          </p>
        </div>
      )}

      <Sezione id="voto" titolo="Il voto di Accademia Previdenza">
        <div className="mt-4">
          <Voto voto={scheda.voto} />
        </div>
        {scheda.voto.punteggio === null && (
          <p className="mt-3 text-inchiostro/90">Voto non calcolabile: {(scheda.voto.motivoAssenza ?? 'dati insufficienti').toLowerCase()}.</p>
        )}
        <p className="mt-3 text-inchiostro/90">
          Mette insieme i rendimenti del comparto negli ultimi anni e i suoi costi: il voto sale quando i rendimenti superano i costi.
        </p>
        <p className="mt-2 text-sm text-inchiostro/80">
          È una valutazione proprietaria di Accademia Previdenza, espressa su una scala di lettura semplificata che serve a confrontare i comparti tra loro: non è un consiglio di acquisto né una raccomandazione di investimento.
        </p>
      </Sezione>

      <Sezione id="costi" titolo="Quanto costa">
        <p className="mt-2 text-inchiostro/90">
          L'indicatore sintetico dei costi (ISC) esprime, in percentuale annua, quanto pesano i costi sul risparmio accumulato, calcolato su
          orizzonti di 2, 5, 10 e 35 anni.
        </p>
        <TabellaValori
          didascalia="Indicatore sintetico dei costi per orizzonte di versamento"
          intestazioni={['Orizzonte', 'Costo annuo']}
          righe={[
            ['2 anni', percentuale(scheda.isc.a2)],
            ['5 anni', percentuale(scheda.isc.a5)],
            ['10 anni', percentuale(scheda.isc.a10)],
            ['35 anni', percentuale(scheda.isc.a35)],
          ]}
        />
      </Sezione>

      <Sezione id="rendimenti" titolo="Come è andato">
        <p className="mt-2 text-inchiostro/90">Rendimento medio annuo composto del comparto sugli ultimi anni.</p>
        <TabellaValori
          didascalia="Rendimento medio annuo per periodo"
          intestazioni={['Periodo', 'Rendimento medio annuo']}
          righe={[
            ['Ultimo anno', percentuale(scheda.rendimenti.a1)],
            ['Ultimi 3 anni', percentuale(scheda.rendimenti.a3)],
            ['Ultimi 5 anni', percentuale(scheda.rendimenti.a5)],
            ['Ultimi 10 anni', percentuale(scheda.rendimenti.a10)],
            ['Ultimi 20 anni', percentuale(scheda.rendimenti.a20)],
          ]}
        />
        <p className="mt-3 text-sm text-inchiostro/80">I rendimenti passati non sono indicativi di quelli futuri.</p>
      </Sezione>

      <Sezione id="composizione" titolo="Dove investe">
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-accento-chiaro p-4">
            <dt className="text-sm font-semibold text-inchiostro/80">Azioni</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{testoOnd(scheda.composizione.azionario)}</dd>
          </div>
          <div className="rounded-xl border border-accento-chiaro p-4">
            <dt className="text-sm font-semibold text-inchiostro/80">Obbligazioni</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums">{testoOnd(scheda.composizione.obbligazionario)}</dd>
          </div>
        </dl>
      </Sezione>

      <Sezione id="dettaglio-costi" titolo="Il dettaglio dei costi">
        <dl className="mt-4 divide-y divide-accento-chiaro rounded-xl border border-accento-chiaro">
          {COSTI_DETTAGLIO.map(([chiave, etichetta]) => (
            <div key={chiave} className="grid gap-1 px-4 py-3 sm:grid-cols-3 sm:gap-4">
              <dt className="font-semibold sm:col-span-1">{etichetta}</dt>
              <dd className="sm:col-span-2">{testoOnd(scheda.costiDettaglio[chiave])}</dd>
            </div>
          ))}
        </dl>
      </Sezione>

      {(sito || nota) && (
        <Sezione id="documenti" titolo="Per saperne di più">
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 font-semibold">
            {nota && (
              <li>
                <a href={nota} target="_blank" rel="noopener noreferrer" className="text-marchio underline underline-offset-4">
                  Nota informativa (si apre in una nuova scheda)
                </a>
              </li>
            )}
            {sito && (
              <li>
                <a href={sito} target="_blank" rel="noopener noreferrer" className="text-marchio underline underline-offset-4">
                  Sito del fondo (si apre in una nuova scheda)
                </a>
              </li>
            )}
          </ul>
        </Sezione>
      )}

      <section aria-labelledby="confronto-su-misura" className="mt-12 rounded-2xl bg-gradient-to-br from-marchio-vivo via-marchio to-marchio-scuro p-6 text-white sm:p-8">
        <h2 id="confronto-su-misura" className="text-xl font-bold">Vuoi un confronto su misura?</h2>
        <p className="mt-2 max-w-2xl text-white/90">Un consulente di Accademia Previdenza può guardare con te la tua situazione.</p>
        <Link
          a={`/contatto?da=${encodeURIComponent(`/fondo/${scheda.slug}`)}`}
          className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-white px-6 font-semibold text-marchio-scuro transition-colors hover:bg-accento-chiaro"
        >
          Parla con un consulente
        </Link>
      </section>
    </article>
  );
};

export const Scheda: React.FC<{ slug: string }> = ({ slug }) => {
  const scheda = schedaPerSlug(slug);
  useTitolo(scheda ? `${scheda.comparto} · ${scheda.fondo}` : 'Fondo non trovato');
  if (!scheda) return <NonTrovata />;
  return <ContenutoScheda scheda={scheda} />;
};
