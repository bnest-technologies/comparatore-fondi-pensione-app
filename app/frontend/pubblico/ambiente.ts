/**
 * Informazioni sull'ambiente in cui gira il sito, decise al momento della costruzione.
 * VITE_VERSIONE_PROVA=1 e la versione che si fa vedere al cliente prima del rilascio.
 */
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;

export const VERSIONE_PROVA: boolean = env?.VITE_VERSIONE_PROVA === '1';
