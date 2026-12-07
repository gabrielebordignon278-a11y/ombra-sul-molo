/**
 * ============================================================================
 * OMBRA SUL MOLO — Tipi e contratti del Taccuino di Krow (`src/notebook/`)
 * ============================================================================
 * Modella esclusivamente la prospettiva investigativa di Krow:
 * - Non accede mai alla categoria di verità (`prova_vera` vs `depistaggio`).
 * - Riceve dati solo attraverso `PlayerItemView` e gli eventi di
 *   `InventoryManager` (osservazione unidirezionale).
 * - Gestisce valutazioni soggettive, reazioni agli interrogatori, note libere,
 *   collegamenti deduttivi e dossier per ciascuno dei 13 NPC del cast.
 */

import type { CharacterProfile, SuspectId } from '../domain/characters';
import type { LocationId } from '../inventory/types';

// ----------------------------------------------------------------------------
// Stati e classificazioni lato Taccuino
// ----------------------------------------------------------------------------

/** Avanzamento di una voce nel Taccuino (rispecchia lo stato visibile dell'indizio). */
export type NotebookEntryState = 'da_esaminare' | 'esaminato' | 'presentato';

/**
 * Classificazione soggettiva assegnata da Krow (o dal giocatore).
 * È del tutto indipendente dalla categoria di sistema (`prova_vera`/`depistaggio`).
 */
export type KrowEvaluation = 'da_valutare' | 'pista_valida' | 'smentito';

/** Tipo di relazione deduttiva tra due indizi nella bacheca di Krow. */
export type DeductionLinkType = 'conferma' | 'contraddizione' | 'correlato';

/** Registrazione della presentazione di un indizio a un singolo NPC. */
export interface InterrogationRecord {
  readonly suspectId: SuspectId;
  /** Sintesi della reazione ottenuta nel dialogo (`null` finché non annotata). */
  readonly reazione: string | null;
  /** Conteggio di quante volte l'indizio è stato mostrato a questo personaggio. */
  readonly numero_presentazioni: number;
}

// ----------------------------------------------------------------------------
// Voce principale del Taccuino (`NotebookEntry`)
// ----------------------------------------------------------------------------

/**
 * Singola scheda indizio del Taccuino di Krow.
 * Combina campi sincronizzati da `PlayerItemView` (sola lettura lato inventario)
 * con i campi esclusivi della mente/deduzione di Krow.
 */
export interface NotebookEntry {
  /** Chiave esterna verso l'ID dell'oggetto in `InventoryManager`. */
  readonly itemId: string;
  /** Nome dell'indizio mostrato nel taccuino. */
  readonly titolo: string;
  /** Scena isometrica in cui Krow ha rinvenuto l'indizio. */
  readonly luogo_ritrovamento: LocationId;
  /** Ordine cronologico di ritrovamento (1, 2, 3...). */
  readonly ordine_scoperta: number;
  /** Stato lato taccuino (`da_esaminare`, `esaminato`, `presentato`). */
  readonly stato_indizio: NotebookEntryState;
  /** True dopo l'esame approfondito (sblocca `sospettato_collegato` e `appunto_esame`). */
  readonly esaminato: boolean;
  /** Valorizzato solo dopo l'esame; altrimenti `null` (anti-spoiler). */
  readonly sospettato_collegato: SuspectId | null;
  /** Appunto sbloccato dall'esame dell'oggetto; altrimenti `null`. */
  readonly appunto_esame: string | null;
  /** Giudizio corrente di Krow sulla validità della pista. */
  readonly valutazione_krow: KrowEvaluation;
  /** Mappa delle presentazioni e reazioni raccolte per ciascun NPC. */
  readonly reazioni_interrogatorio: Readonly<
    Partial<Record<SuspectId, InterrogationRecord>>
  >;
  /** Nota personale libera (opzionale) annotata dal giocatore. */
  readonly nota_personale: string;
  /** False quando la scheda è nuova o appena aggiornata (per badge UI). */
  readonly letto: boolean;
}

// ----------------------------------------------------------------------------
// Collegamenti deduttivi e Dossier per personaggio
// ----------------------------------------------------------------------------

/** Collegamento tra due indizi già presenti nel Taccuino di Krow. */
export interface DeductionLink {
  readonly id: string;
  readonly fromItemId: string;
  readonly toItemId: string;
  readonly tipo: DeductionLinkType;
  readonly nota: string;
}

/** Singola reazione raggruppata dentro il dossier di un personaggio. */
export interface DossierReactionSummary {
  readonly itemId: string;
  readonly titolo: string;
  readonly record: InterrogationRecord;
}

/** Vista derivata del dossier investigativo per uno dei 13 NPC del cast. */
export interface SuspectDossier {
  readonly profile: CharacterProfile;
  /** Indizi già esaminati che risultano collegati a questo personaggio. */
  readonly indizi_collegati: readonly NotebookEntry[];
  /** Indizi che Krow ha già presentato a questo personaggio. */
  readonly indizi_presentati: readonly NotebookEntry[];
  /** Storico delle reazioni ottenute interrogando questo personaggio. */
  readonly reazioni_raccolte: readonly DossierReactionSummary[];
  readonly piste_valide: number;
  readonly piste_smentite: number;
  readonly piste_da_valutare: number;
}

/** Statistiche aggregate del Taccuino (HUD, progresso indagine, debug). */
export interface NotebookStats {
  readonly totale_voci: number;
  readonly non_lette: number;
  readonly per_stato: Readonly<Record<NotebookEntryState, number>>;
  readonly per_valutazione: Readonly<Record<KrowEvaluation, number>>;
  readonly totale_collegamenti: number;
  readonly sospettati_con_indizi: number;
}

// ----------------------------------------------------------------------------
// Risultati delle operazioni, Eventi e Persistenza
// ----------------------------------------------------------------------------

export type NotebookErrorCode =
  | 'ENTRY_NOT_FOUND'
  | 'SELF_LINK_NOT_ALLOWED'
  | 'DUPLICATE_LINK'
  | 'LINK_NOT_FOUND';

export type NotebookResult<T> =
  | { readonly ok: true; readonly data: T; readonly changed: boolean }
  | { readonly ok: false; readonly reason: NotebookErrorCode; readonly message: string };

export type NotebookEntryUpdateReason =
  | 'examined'
  | 'presented'
  | 'evaluation'
  | 'note'
  | 'reaction'
  | 'read';

export type NotebookSyncReason = 'loaded' | 'reset' | 'deserialized';

/** Eventi tipizzati emessi da `NotebookManager` verso la futura UI. */
export interface NotebookEventMap {
  'notebook:entryAdded': {
    readonly entry: NotebookEntry;
  };
  'notebook:entryUpdated': {
    readonly entry: NotebookEntry;
    readonly reason: NotebookEntryUpdateReason;
  };
  'notebook:linkAdded': {
    readonly link: DeductionLink;
  };
  'notebook:linkRemoved': {
    readonly link: DeductionLink;
  };
  'notebook:synced': {
    readonly reason: NotebookSyncReason;
  };
}

export type NotebookEventName = keyof NotebookEventMap;
export type NotebookEventListener<K extends NotebookEventName> = (
  payload: NotebookEventMap[K]
) => void;

/**
 * Metadati esclusivi del taccuino salvati per ciascun `itemId`.
 * Non duplica titolo, luogo o testi statici già gestiti da `InventoryManager`.
 */
export interface SerializedNotebookEntryMetadata {
  readonly valutazione_krow: KrowEvaluation;
  readonly reazioni_interrogatorio: Partial<
    Record<SuspectId, InterrogationRecord>
  >;
  readonly nota_personale: string;
  readonly letto: boolean;
}

/** Formato JSON versionato per salvataggio e caricamento del Taccuino. */
export interface SerializedNotebookState {
  readonly version: 1;
  readonly entries: Record<string, SerializedNotebookEntryMetadata>;
  readonly links: DeductionLink[];
}
