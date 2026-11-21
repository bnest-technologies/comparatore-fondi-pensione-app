import { SCHEDE, type SchedaPubblica } from './schedaPubblica';

/**
 * Fondi di categoria (negoziali): possono iscriversi solo i lavoratori del settore o del
 * contratto a cui il fondo e riservato. Per questo non entrano nell'elenco dei fondi
 * proposti a chiunque, ma in un avviso dedicato a chi indica il proprio contratto.
 *
 * L'elenco dei contratti da coprire lo fornisce il cliente: finche non arriva si parte da
 * quelli presenti nei dati COVIP (32 contratti, un fondo ciascuno).
 */
export type ContrattoRiferimento = {
  /** Identificativo stabile ricavato dal testo del contratto */
  id: string;
  /** Testo del contratto o settore, cosi come lo mostra COVIP */
  etichetta: string;
  /** Nome del fondo negoziale */
  fondo: string;
  nAlbo: number;
  sitoWeb: string | null;
  comparti: readonly SchedaPubblica[];
};

export function creaIdContratto(etichetta: string): string {
  return etichetta
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

function costruisciContratti(): ContrattoRiferimento[] {
  const perEtichetta = new Map<string, SchedaPubblica[]>();
  for (const scheda of SCHEDE) {
    if (scheda.tipo !== 'FPN' || !scheda.contrattoRiferimento) continue;
    const gruppo = perEtichetta.get(scheda.contrattoRiferimento) ?? [];
    gruppo.push(scheda);
    perEtichetta.set(scheda.contrattoRiferimento, gruppo);
  }
  return [...perEtichetta.entries()]
    .map(([etichetta, comparti]) => ({
      id: creaIdContratto(etichetta),
      etichetta,
      fondo: comparti[0].fondo,
      nAlbo: comparti[0].nAlbo,
      sitoWeb: comparti[0].sitoWeb,
      comparti,
    }))
    .sort((a, b) => a.etichetta.localeCompare(b.etichetta, 'it'));
}

export const CONTRATTI: readonly ContrattoRiferimento[] = costruisciContratti();

export function contrattoPerId(id: string): ContrattoRiferimento | undefined {
  return CONTRATTI.find((c) => c.id === id);
}
