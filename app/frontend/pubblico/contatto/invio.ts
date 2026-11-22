/**
 * Invio della richiesta al backend. Distingue gli esiti in codici, cosi la pagina puo dire all'utente
 * cosa fare: riprovare subito, aspettare o controllare i dati.
 */
export type CodiceErrore = 'troppo_veloce' | 'troppe_richieste' | 'servizio' | 'rete' | 'non_valido';
export type EsitoInvio = { ok: true; codice?: undefined } | { ok: false; codice: CodiceErrore };

export const MESSAGGI_ERRORE: Record<CodiceErrore, string> = {
  troppo_veloce: 'Hai inviato il modulo molto in fretta. Aspetta qualche secondo e riprova.',
  troppe_richieste: 'Hai inviato molte richieste ravvicinate. Riprova più tardi.',
  servizio: 'Non siamo riusciti a inviare la richiesta. Riprova tra poco.',
  rete: 'Non riusciamo a collegarci. Controlla la connessione e riprova.',
  non_valido: 'Controlla i dati inseriti e riprova.',
};

const baseApi = (): string => {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return (env?.VITE_API_BASE ?? '').replace(/\/+$/, '');
};

export async function inviaRichiesta(
  richiesta: unknown,
  opzioni: { fetchFn?: typeof fetch; base?: string; timeoutMs?: number } = {},
): Promise<EsitoInvio> {
  const { fetchFn = fetch, timeoutMs = 20000 } = opzioni;
  const base = (opzioni.base ?? baseApi()).replace(/\/+$/, '');
  const controllo = new AbortController();
  const timer = setTimeout(() => controllo.abort(), timeoutMs);
  try {
    const risposta = await fetchFn(`${base}/api/pubblico/contatto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(richiesta),
      signal: controllo.signal,
    });
    if (risposta.ok) return { ok: true };
    if (risposta.status === 422) return { ok: false, codice: 'non_valido' };
    if (risposta.status === 429) {
      const dettaglio = await risposta.json().catch(() => null) as { detail?: { codice?: string } } | null;
      return { ok: false, codice: dettaglio?.detail?.codice === 'troppo_veloce' ? 'troppo_veloce' : 'troppe_richieste' };
    }
    return { ok: false, codice: 'servizio' };
  } catch {
    return { ok: false, codice: 'rete' };
  } finally {
    clearTimeout(timer);
  }
}
