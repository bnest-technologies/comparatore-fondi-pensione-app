import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigazione } from '../router';
import { useTitolo } from '../componenti/Struttura';
import { MODULO_VUOTO, costruisciRichiesta, origineSicura, valida, type Errori, type Modulo } from '../contatto/validazione';
import { MESSAGGI_ERRORE, inviaRichiesta, type CodiceErrore } from '../contatto/invio';
import { risposteDaRicerca } from '../percorso/indirizzo';
import { VERSIONE_PROVA } from '../ambiente';

const CAMPO = 'mt-1 block min-h-12 w-full rounded-lg border bg-white px-3 text-lg text-inchiostro';

type Stato = 'compilazione' | 'invio' | 'inviata';

const Campo: React.FC<{
  id: keyof Modulo;
  etichetta: string;
  errore?: string;
  aiuto?: string;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined; className: string }) => React.ReactNode;
}> = ({ id, etichetta, errore, aiuto, children }) => {
  const descrizioni = [aiuto ? `${id}-aiuto` : null, errore ? `${id}-errore` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-base font-semibold">{etichetta}</label>
      {aiuto && <p id={`${id}-aiuto`} className="text-sm text-inchiostro/80">{aiuto}</p>}
      {children({ id, 'aria-invalid': Boolean(errore), 'aria-describedby': descrizioni, className: `${CAMPO} ${errore ? 'border-red-600' : 'border-slate-300'}` })}
      {errore && <p id={`${id}-errore`} role="alert" className="mt-1 text-base font-semibold text-red-700">{errore}</p>}
    </div>
  );
};

export const Contatto: React.FC = () => {
  useTitolo('Parla con un consulente');
  const { ricerca } = useNavigazione();
  const [modulo, setModulo] = useState<Modulo>(MODULO_VUOTO);
  const [errori, setErrori] = useState<Errori>({});
  const [stato, setStato] = useState<Stato>('compilazione');
  const [erroreInvio, setErroreInvio] = useState<CodiceErrore | null>(null);
  const [sitoWeb, setSitoWeb] = useState('');
  const inizio = useRef(Date.now());
  const titolo = useRef<HTMLHeadingElement>(null);

  // contesto utile al consulente: da dove arriva e cosa ha risposto al percorso
  const contesto = useMemo(() => {
    const r = risposteDaRicerca(ricerca);
    const c: Record<string, string> = {};
    if (r.situazione) c.s = r.situazione;
    if (r.orizzonte) c.o = r.orizzonte;
    if (r.rischio) c.r = r.rischio;
    if (r.contratto) c.c = r.contratto;
    return c;
  }, [ricerca]);
  const origine = useMemo(() => origineSicura(new URLSearchParams(ricerca).get('da')), [ricerca]);

  useEffect(() => {
    if (stato === 'inviata') titolo.current?.focus();
  }, [stato]);

  const cambia = <K extends keyof Modulo>(campo: K, valore: Modulo[K]) => {
    setModulo((m) => ({ ...m, [campo]: valore }));
    if (errori[campo]) setErrori((e) => ({ ...e, [campo]: undefined }));
  };

  const invia = async (e: React.FormEvent) => {
    e.preventDefault();
    const trovati = valida(modulo);
    setErrori(trovati);
    const primo = (['nome', 'email', 'telefono', 'messaggio', 'consenso'] as const).find((k) => trovati[k]);
    if (primo) {
      document.getElementById(primo)?.focus();
      return;
    }
    setStato('invio');
    setErroreInvio(null);
    const esito = await inviaRichiesta(
      costruisciRichiesta(modulo, { origine, contesto, sitoWeb, msCompilazione: Date.now() - inizio.current }),
    );
    if (esito.ok) setStato('inviata');
    else {
      setStato('compilazione');
      setErroreInvio(esito.codice ?? 'servizio');
    }
  };

  if (stato === 'inviata') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
        <h1 ref={titolo} tabIndex={-1} className="text-3xl font-extrabold text-marchio-scuro focus-visible:ring-0">Richiesta inviata</h1>
        <p className="mt-4 text-lg" role="status">
          Grazie, {modulo.nome.split(' ')[0]}. Un consulente di Accademia Previdenza ti ricontatterà al recapito che ci hai lasciato.
        </p>
        {VERSIONE_PROVA && (
          <p role="note" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
            Versione di prova: questa richiesta non è stata inviata a nessuno.
          </p>
        )}
        <p className="mt-6">
          <Link a="/fondi" className="font-semibold text-marchio underline underline-offset-4">Continua a guardare i fondi</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-gradient-to-b from-sfondo to-white">
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-balance text-3xl font-extrabold leading-tight text-marchio-scuro sm:text-4xl">Parla con un consulente</h1>
      <p className="mt-4 text-lg text-inchiostro">
        Lasciaci i tuoi recapiti: un consulente di Accademia Previdenza ti ricontatta per guardare insieme la tua situazione. Non devi registrarti.
      </p>

      <form onSubmit={invia} noValidate className="mt-8 grid gap-5" aria-label="Richiesta di contatto">
        {erroreInvio && (
          <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
            <p className="font-semibold">{MESSAGGI_ERRORE[erroreInvio]}</p>
          </div>
        )}

        <Campo id="nome" etichetta="Nome e cognome" errore={errori.nome}>
          {(p) => <input {...p} type="text" autoComplete="name" value={modulo.nome} onChange={(e) => cambia('nome', e.target.value)} maxLength={100} />}
        </Campo>
        <Campo id="email" etichetta="Email" errore={errori.email}>
          {(p) => <input {...p} type="email" autoComplete="email" inputMode="email" value={modulo.email} onChange={(e) => cambia('email', e.target.value)} maxLength={254} />}
        </Campo>
        <Campo id="telefono" etichetta="Telefono" errore={errori.telefono} aiuto="Il numero a cui preferisci essere richiamato.">
          {(p) => <input {...p} type="tel" autoComplete="tel" inputMode="tel" value={modulo.telefono} onChange={(e) => cambia('telefono', e.target.value)} maxLength={25} />}
        </Campo>
        <Campo id="messaggio" etichetta="Messaggio (facoltativo)" errore={errori.messaggio}>
          {(p) => <textarea {...p} rows={4} value={modulo.messaggio} onChange={(e) => cambia('messaggio', e.target.value)} maxLength={1000} />}
        </Campo>

        {/* campo trappola: nascosto a chi usa il sito, lo compilano solo i programmi automatici */}
        <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
          <label>
            Non compilare questo campo
            <input type="text" name="sito_web" tabIndex={-1} autoComplete="off" value={sitoWeb} onChange={(e) => setSitoWeb(e.target.value)} />
          </label>
        </div>

        <div>
          <label className="flex items-start gap-3">
            <input
              id="consenso"
              type="checkbox"
              checked={modulo.consenso}
              onChange={(e) => cambia('consenso', e.target.checked)}
              aria-invalid={Boolean(errori.consenso)}
              aria-describedby={errori.consenso ? 'consenso-errore' : undefined}
              className="mt-1 h-6 w-6 shrink-0 accent-marchio"
            />
            <span className="text-base">
              Ho letto l'<Link a="/privacy" target="_blank" className="font-semibold text-marchio underline underline-offset-4">informativa privacy</Link> e
              acconsento al trattamento dei miei dati per essere ricontattato.
            </span>
          </label>
          {errori.consenso && <p id="consenso-errore" role="alert" className="mt-1 text-base font-semibold text-red-700">{errori.consenso}</p>}
        </div>

        <button
          type="submit"
          disabled={stato === 'invio'}
          className="min-h-12 rounded-xl bg-marchio px-8 text-lg font-semibold text-white transition-colors hover:bg-marchio-scuro disabled:cursor-wait disabled:bg-slate-400"
        >
          {stato === 'invio' ? 'Invio in corso…' : 'Invia la richiesta'}
        </button>
        <p className="text-sm text-inchiostro/80">Usiamo i tuoi dati solo per ricontattarti e non li conserviamo oltre l'invio della richiesta.</p>
      </form>
    </div>
    </div>
  );
};
