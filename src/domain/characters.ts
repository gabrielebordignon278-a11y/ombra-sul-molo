/**
 * ============================================================================
 * OMBRA SUL MOLO — Cast ufficiale dei 14 personaggi
 * ============================================================================
 * Sorgente di verità condivisa tra `src/inventory/`, `src/notebook/` e i
 * futuri moduli di dialogo/scena.
 *
 * Distinzione chiave:
 * - `CharacterId`: tutti i 14 personaggi (incluso il protagonista `krow`).
 * - `SuspectId`: i 13 NPC interrogabili o collegabili agli indizi
 *   (`Exclude<CharacterId, 'krow'>`).
 */

/** Definizione statica di un personaggio del cast di "Ombra sul Molo". */
export interface CharacterProfile {
  readonly id: CharacterId;
  readonly nome: string;
  readonly soprannome: string | null;
  readonly specie: string;
  readonly ruolo: string;
  readonly isProtagonist: boolean;
}

/** Catalogo canonico dei 14 personaggi. */
export const CHARACTER_CATALOG = {
  krow: {
    id: 'krow',
    nome: 'Krow',
    soprannome: null,
    specie: 'Corvo',
    ruolo: 'Investigatore protagonista',
    isProtagonist: true,
  },
  brando: {
    id: 'brando',
    nome: 'Brando',
    soprannome: null,
    specie: 'Rana',
    ruolo: 'Oste e taverniere della Taverna di Brando',
    isProtagonist: false,
  },
  viviana: {
    id: 'viviana',
    nome: 'Viviana',
    soprannome: 'La Vipera',
    specie: 'Vipera',
    ruolo: 'Mente del contrabbando portuale',
    isProtagonist: false,
  },
  grugno: {
    id: 'grugno',
    nome: 'Ispettore Grugno',
    soprannome: null,
    specie: 'Maiale',
    ruolo: 'Ispettore di polizia',
    isProtagonist: false,
  },
  tobia: {
    id: 'tobia',
    nome: 'Tobia',
    soprannome: null,
    specie: 'Gufo',
    ruolo: 'Sagrestano custode della Chiesa e del Cimitero',
    isProtagonist: false,
  },
  olga: {
    id: 'olga',
    nome: 'Olga',
    soprannome: 'La Contessa',
    specie: 'Gatto',
    ruolo: 'Nobildonna decaduta della zona residenziale / Piazza Alta',
    isProtagonist: false,
  },
  silas: {
    id: 'silas',
    nome: 'Silas',
    soprannome: "Il Maestro d'Ascia",
    specie: 'Talpa',
    ruolo: "Vecchio maestro d'ascia del cantiere",
    isProtagonist: false,
  },
  bulldog: {
    id: 'bulldog',
    nome: 'Il Bulldog',
    soprannome: 'Il Guardiano',
    specie: 'Bulldog',
    ruolo: 'Guardiano e vigilante del molo',
    isProtagonist: false,
  },
  vane: {
    id: 'vane',
    nome: 'Comandante Vane',
    soprannome: null,
    specie: 'Pellicano',
    ruolo: 'Capitano del porto',
    isProtagonist: false,
  },
  arsenio: {
    id: 'arsenio',
    nome: 'Arsenio',
    soprannome: 'Lo Sciacallo',
    specie: 'Sciacallo',
    ruolo: 'Tombarolo del cimitero',
    isProtagonist: false,
  },
  edoardo: {
    id: 'edoardo',
    nome: 'Edoardo',
    soprannome: 'Il Camaleonte',
    specie: 'Camaleonte',
    ruolo: "Giornalista d'inchiesta forestiero",
    isProtagonist: false,
  },
  bram: {
    id: 'bram',
    nome: 'Bram',
    soprannome: 'Il Fabbro',
    specie: 'Cinghiale',
    ruolo: 'Fabbro del porto',
    isProtagonist: false,
  },
  gedeone: {
    id: 'gedeone',
    nome: 'Gedeone',
    soprannome: 'Il Mendicante',
    specie: 'Topo',
    ruolo: 'Anziano mendicante con coppola rattoppata',
    isProtagonist: false,
  },
  tazio: {
    id: 'tazio',
    nome: 'Tazio',
    soprannome: 'Il Castoro',
    specie: 'Castoro',
    ruolo: 'Artigiano delle casse dal doppio fondo',
    isProtagonist: false,
  },
} as const;

/** Identificatore di uno qualsiasi dei 14 personaggi del cast. */
export type CharacterId = keyof typeof CHARACTER_CATALOG;

/** Identificatore di uno dei 13 NPC interrogabili / sospettati (escluso Krow). */
export type SuspectId = Exclude<CharacterId, 'krow'>;

/** Elenco ordinato di tutti i 14 ID personaggio. */
export const CHARACTER_IDS = Object.keys(CHARACTER_CATALOG) as readonly CharacterId[];

/** Elenco ordinato dei 13 NPC interrogabili / sospettati. */
export const SUSPECT_IDS: readonly SuspectId[] = [
  'brando',
  'viviana',
  'grugno',
  'tobia',
  'olga',
  'silas',
  'bulldog',
  'vane',
  'arsenio',
  'edoardo',
  'bram',
  'gedeone',
  'tazio',
] as const;

/** Mappa rapida di etichette leggibili per tutti i 14 personaggi. */
export const CHARACTER_LABELS: Readonly<Record<CharacterId, string>> = {
  krow: 'Krow',
  brando: 'Brando',
  viviana: 'Viviana ("La Vipera")',
  grugno: 'Ispettore Grugno',
  tobia: 'Tobia',
  olga: 'Olga ("La Contessa")',
  silas: 'Silas ("Il Maestro d\'Ascia")',
  bulldog: 'Il Bulldog ("Il Guardiano")',
  vane: 'Comandante Vane',
  arsenio: 'Arsenio ("Lo Sciacallo")',
  edoardo: 'Edoardo ("Il Camaleonte")',
  bram: 'Bram ("Il Fabbro")',
  gedeone: 'Gedeone ("Il Mendicante")',
  tazio: 'Tazio ("Il Castoro")',
};

/** Mappa rapida di etichette leggibili per i 13 NPC / sospettati. */
export const SUSPECT_LABELS: Readonly<Record<SuspectId, string>> = {
  brando: CHARACTER_LABELS.brando,
  viviana: CHARACTER_LABELS.viviana,
  grugno: CHARACTER_LABELS.grugno,
  tobia: CHARACTER_LABELS.tobia,
  olga: CHARACTER_LABELS.olga,
  silas: CHARACTER_LABELS.silas,
  bulldog: CHARACTER_LABELS.bulldog,
  vane: CHARACTER_LABELS.vane,
  arsenio: CHARACTER_LABELS.arsenio,
  edoardo: CHARACTER_LABELS.edoardo,
  bram: CHARACTER_LABELS.bram,
  gedeone: CHARACTER_LABELS.gedeone,
  tazio: CHARACTER_LABELS.tazio,
};

const SUSPECT_ID_SET: ReadonlySet<string> = new Set<string>(SUSPECT_IDS);

/** Type guard runtime per validare un `SuspectId` (es. in deserializzazione JSON). */
export function isSuspectId(value: unknown): value is SuspectId {
  return typeof value === 'string' && SUSPECT_ID_SET.has(value);
}

/** Restituisce il profilo statico completo di un personaggio del cast. */
export function getCharacterProfile(id: CharacterId): CharacterProfile {
  return CHARACTER_CATALOG[id];
}
