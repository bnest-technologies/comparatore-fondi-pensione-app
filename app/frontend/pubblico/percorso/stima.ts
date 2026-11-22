import {
  CRESCITA_SALARIO_PREDEFINITA,
  INFLAZIONE_ATTESA,
  calcolaAliquotaSostitutiva,
  calcolaMontante,
  calcolaMontanteTFR,
  calcolaRisparmioFiscaleAnnuo,
  calcolaTfrAnnuoDaRal,
  sommaContributi,
} from '../../utils/simulatorCalc';
import type { SchedaPubblica } from '../dati/schedaPubblica';

/**
 * Stima del capitale a fine versamenti, in EURO DI OGGI, per un comparto.
 *
 * Usa gli stessi calcoli del simulatore dei consulenti (utils/simulatorCalc): rendimento storico
 * del comparto reso reale con l'inflazione attesa (2%, come nelle istruzioni COVIP sulle
 * proiezioni), crescita reale del salario, risparmio fiscale reinvestito e imposta sostitutiva.
 * Cambia una cosa, in senso prudente: il TFR non e deducibile, quindi non entra nel risparmio fiscale.
 *
 * Non e una previsione: il rendimento storico non e garantito. La rendita (il capitale
 * trasformato in pensione mensile) non si calcola qui: dipende dalla tariffa di ogni fondo.
 */
export type InputStima = {
  /** anni di versamento da qui alla pensione */
  anni: number;
  /** versamento volontario, euro al mese */
  contributoMensile: number;
  /** reddito annuo lordo, serve per le imposte */
  ral: number;
  /** destinare il TFR al fondo (solo dipendenti) */
  versaTfr: boolean;
  /** contributo del datore di lavoro, in % della RAL (solo dipendenti) */
  contributoDatorePerc: number;
  /** rendimento storico annuo del comparto, in % nominale */
  rendimentoNominale: number;
};

export type EsitoStima = {
  versatoTotale: number;
  capitaleNetto: number;
  risparmioFiscaleTotale: number;
  /** quanto varrebbe il solo TFR lasciato in azienda, per confronto; null se il TFR non e versato */
  capitaleSoloTfrInAzienda: number | null;
  tfrAnnuo: number;
};

const finito = (v: number) => (Number.isFinite(v) ? v : 0);

export function stimaCapitale(i: InputStima): EsitoStima {
  const anni = Math.max(1, Math.round(i.anni));
  const ral = Math.max(0, finito(i.ral));
  const volontario = Math.max(0, finito(i.contributoMensile)) * 12;
  const datore = (ral * Math.max(0, finito(i.contributoDatorePerc))) / 100;
  const tfr = i.versaTfr ? calcolaTfrAnnuoDaRal(ral) : 0;
  const contributoAnnuo = volontario + datore + tfr;

  // il TFR non e deducibile: il risparmio fiscale riguarda solo versamento volontario e datore
  const { risparmioAnnuo } = calcolaRisparmioFiscaleAnnuo(volontario + datore, ral);
  const serie = calcolaMontante(0, contributoAnnuo + risparmioAnnuo, i.rendimentoNominale, anni, CRESCITA_SALARIO_PREDEFINITA);
  const lordo = serie[anni];

  // si aderisce oggi: l'imposta sostitutiva parte dal 15% e scende dopo 15 anni di partecipazione
  const annoCorrente = new Date().getFullYear();
  const { aliquota } = calcolaAliquotaSostitutiva(annoCorrente, annoCorrente, anni);

  return {
    versatoTotale: sommaContributi(contributoAnnuo, anni, CRESCITA_SALARIO_PREDEFINITA),
    capitaleNetto: lordo * (1 - aliquota),
    risparmioFiscaleTotale: sommaContributi(risparmioAnnuo, anni, CRESCITA_SALARIO_PREDEFINITA),
    capitaleSoloTfrInAzienda: i.versaTfr ? calcolaMontanteTFR(0, tfr, anni, CRESCITA_SALARIO_PREDEFINITA)[anni] : null,
    tfrAnnuo: tfr,
  };
}

/** Rendimento storico da usare nella stima: 10 anni, altrimenti 20, 5, 3 o 1. Nessuno -> null. */
export function rendimentoPerStima(scheda: SchedaPubblica): { valore: number; anni: 1 | 3 | 5 | 10 | 20 } | null {
  const r = scheda.rendimenti;
  if (r.a10 !== null) return { valore: r.a10, anni: 10 };
  if (r.a20 !== null) return { valore: r.a20, anni: 20 };
  if (r.a5 !== null) return { valore: r.a5, anni: 5 };
  if (r.a3 !== null) return { valore: r.a3, anni: 3 };
  if (r.a1 !== null) return { valore: r.a1, anni: 1 };
  return null;
}

/** Stima per un comparto, o null se non ha alcun rendimento storico su cui basarla. */
export function stimaPerScheda(scheda: SchedaPubblica, base: Omit<InputStima, 'rendimentoNominale'>) {
  const r = rendimentoPerStima(scheda);
  if (!r) return null;
  return { ...stimaCapitale({ ...base, rendimentoNominale: r.valore }), rendimentoUsato: r };
}

export const IPOTESI_STIMA: readonly string[] = [
  `Valori in euro di oggi: tolta un'inflazione attesa del ${INFLAZIONE_ATTESA}% annuo.`,
  'Il rendimento è quello medio storico del comparto: non è garantito e può essere diverso in futuro.',
  'Il tuo stipendio, e quindi i versamenti, crescono dello 0,5% annuo in termini reali.',
  'Il capitale è al netto dell\'imposta sostitutiva sui rendimenti; il risparmio fiscale sui versamenti deducibili viene reinvestito.',
  'La stima non è la rendita: quanto si traduce in pensione mensile dipende dalla tariffa del fondo.',
];
