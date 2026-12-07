/**
 * ============================================================================
 * OMBRA SUL MOLO — Tipi e contratti del modulo Inventario
 * ============================================================================
 * Questo file definisce lo schema dati tipizzato degli oggetti, degli stati
 * di avanzamento, degli eventi emessi dal manager e della vista "anti-spoiler"
 * destinata alla UI e al Taccuino di Krow.
 *
 * Scelta architetturale chiave:
 * - Le definizioni del catalogo (`ItemDefinition`) sono statiche e immutabili.
 * - Lo stato runtime (`ItemRuntimeState`) è separato e facilmente serializzabile
 *   in JSON per il salvataggio/caricamento della partita.
 * - La `categoria` (`prova_vera` vs `depistaggio`) rappresenta la "verità di
 *   sistema" e NON viene mai esposta direttamente nelle viste giocatore
 *   (`PlayerItemView`), così da non spoilerare la natura dell'indizio.
 */

import {
  SUSPECT_LABELS,
  type CharacterId,
  type SuspectId,
} from '../domain/characters';

export { SUSPECT_LABELS, type CharacterId, type SuspectId };

// ----------------------------------------------------------------------------
// Tassonomia del dominio (categorie, stati, luoghi, sospettati)
// ----------------------------------------------------------------------------

/** Categorie di sistema degli oggetti (lato game design / logica di verità). */
export type ClueCategory = 'prova_vera' | 'depistaggio';
export type ItemCategory = ClueCategory | 'utilita';

/** Categoria sicura visibile al giocatore (nasconde prova_vera vs depistaggio). */
export type VisibleItemKind = 'indizio' | 'utilita';

/**
 * Ciclo di vita dell'oggetto nel mondo e nell'inventario di Krow.
 * Transizioni consentite:
 *   nascosto -> raccolto -> esaminato -> presentato
 *   (e inoltre raccolto -> presentato se Krow mostra subito l'oggetto).
 */
export type ItemState = 'nascosto' | 'raccolto' | 'esaminato' | 'presentato';

/** Luoghi esplorabili nelle scene isometriche 2.5D di "Ombra sul Molo". */
export type LocationId =
  | 'molo_principale'
  | 'taverna_brando'
  | 'magazzino_merci'
  | 'capitaneria'
  | 'cantiere_navale'
  | 'chiesa_cimitero'
  | 'piazza_alta';

/** Etichette leggibili per i luoghi (utili per debug, log e futura UI). */
export const LOCATION_LABELS: Readonly<Record<LocationId, string>> = {
  molo_principale: 'Molo Principale',
  taverna_brando: 'Taverna di Brando',
  magazzino_merci: 'Magazzino Merci n. 4',
  capitaneria: 'Capitaneria di Porto',
  cantiere_navale: 'Cantiere Navale e Botteghe',
  chiesa_cimitero: 'Chiesa e Cimitero',
  piazza_alta: 'Zona Residenziale / Piazza Alta',
};

// ----------------------------------------------------------------------------
// Definizione statica dell'oggetto (Discriminated Union)
// ----------------------------------------------------------------------------

/** Campi comuni a tutti i 28 oggetti del catalogo. */
interface BaseItemDefinition {
  /** Identificatore univoco stabile (es. "pv_01_registro_strappato"). */
  readonly id: string;
  /** Nome dell'oggetto mostrato a schermo. */
  readonly nome: string;
  /** Scena isometrica in cui l'oggetto si trova all'inizio della partita. */
  readonly luogo_iniziale: LocationId;
  /** Descrizione immediata alla raccolta, prima di un esame approfondito. */
  readonly descrizione_breve: string;
  /** Descrizione dettagliata rivelata quando Krow esamina l'oggetto. */
  readonly descrizione_esame: string;
}

/**
 * Oggetto investigativo (`prova_vera` o `depistaggio`).
 * Il type system impone che abbia SEMPRE un `sospettato_collegato` e un
 * `indizio_taccuino` da sbloccare nel Taccuino di Krow all'esame.
 */
export interface ClueItemDefinition extends BaseItemDefinition {
  readonly categoria: ClueCategory;
  readonly sospettato_collegato: SuspectId;
  /** Appunto investigativo che confluisce nel Taccuino di Krow dopo l'esame. */
  readonly indizio_taccuino: string;
}

/**
 * Oggetto pratico (`utilita`), usato per esplorazione o sblocco di hotspot.
 * Non ha sospettati collegati e non genera schede indizio nel Taccuino.
 */
export interface UtilityItemDefinition extends BaseItemDefinition {
  readonly categoria: 'utilita';
  readonly sospettato_collegato: null;
  readonly indizio_taccuino: null;
}

/** Unione discriminata su `categoria` per tutti gli oggetti del gioco. */
export type ItemDefinition = ClueItemDefinition | UtilityItemDefinition;

// ----------------------------------------------------------------------------
// Stato runtime, viste combinate e vista anti-spoiler
// ----------------------------------------------------------------------------

/**
 * Stato mutabile di un singolo oggetto durante la partita.
 * Separato da `ItemDefinition` per rendere il salvataggio compatto e robusto.
 */
export interface ItemRuntimeState {
  /** Stato corrente dell'oggetto. */
  stato: ItemState;
  /**
   * Flag interno che registra se Krow ha eseguito l'esame approfondito.
   * Evita softlock nel caso in cui un oggetto venga mostrato subito
   * (`raccolto -> presentato`) e poi esaminato in un secondo momento.
   */
  esaminato: boolean;
  /** Elenco senza duplicati dei sospettati a cui l'oggetto è stato mostrato. */
  presentato_a: SuspectId[];
  /** Indice progressivo di raccolta (1, 2, 3...) oppure null se ancora nascosto. */
  ordine_raccolta: number | null;
}

/** Versione immutabile dello stato runtime esposta negli snapshot di lettura. */
export interface ReadonlyItemRuntimeState {
  readonly stato: ItemState;
  readonly esaminato: boolean;
  readonly presentato_a: readonly SuspectId[];
  readonly ordine_raccolta: number | null;
}

/** Snapshot completo di un oggetto investigativo (prova vera o depistaggio). */
export type ClueInventoryItem = ClueItemDefinition & ReadonlyItemRuntimeState;

/** Snapshot completo di un oggetto di utilità. */
export type UtilityInventoryItem = UtilityItemDefinition &
  ReadonlyItemRuntimeState;

/**
 * Snapshot completo (definizione + stato runtime) per uso interno al motore
 * di gioco (logica investigativa, dialoghi, verifiche sui finali, debug).
 */
export type InventoryItem = ClueInventoryItem | UtilityInventoryItem;

/**
 * Vista "anti-spoiler" destinata a UI inventario e Taccuino di Krow.
 * - Nasconde `prova_vera` vs `depistaggio` dietro `tipo_visibile: 'indizio'`.
 * - Rivela `sospettato_collegato_visibile` e `indizio_taccuino_visibile`
 *   solo dopo che Krow ha effettivamente esaminato l'oggetto.
 */
export interface PlayerItemView {
  readonly id: string;
  readonly nome: string;
  readonly tipo_visibile: VisibleItemKind;
  readonly luogo_iniziale: LocationId;
  readonly stato: ItemState;
  readonly esaminato: boolean;
  readonly presentato_a: readonly SuspectId[];
  readonly ordine_raccolta: number | null;
  /** Mostra `descrizione_esame` se esaminato, altrimenti `descrizione_breve`. */
  readonly descrizione_visibile: string;
  /** Valorizzato solo per indizi già esaminati; altrimenti `null`. */
  readonly sospettato_collegato_visibile: SuspectId | null;
  /** Valorizzato solo per indizi già esaminati; altrimenti `null`. */
  readonly indizio_taccuino_visibile: string | null;
}

// ----------------------------------------------------------------------------
// Risultati delle transizioni, statistiche, eventi e persistenza
// ----------------------------------------------------------------------------

export type TransitionErrorCode =
  | 'ITEM_NOT_FOUND'
  | 'ITEM_HIDDEN'
  | 'INVALID_TRANSITION'
  | 'UTILITY_NOT_PRESENTABLE';

export type TransitionResult =
  | {
      readonly ok: true;
      readonly item: InventoryItem;
      /** False se l'operazione era idempotente (es. oggetto già esaminato). */
      readonly changed: boolean;
    }
  | {
      readonly ok: false;
      readonly reason: TransitionErrorCode;
      readonly message: string;
    };

/** Statistiche aggregate dell'inventario (debug, HUD, condizioni di finale). */
export interface InventoryStats {
  readonly totale: number;
  readonly per_stato: Readonly<Record<ItemState, number>>;
  readonly per_categoria: Readonly<Record<ItemCategory, number>>;
  readonly raccolti_per_categoria: Readonly<Record<ItemCategory, number>>;
  readonly esaminati_totali: number;
  readonly indizi_esaminati: number;
}

/** Mappa tipizzata degli eventi emessi da `InventoryManager`. */
export interface InventoryEventMap {
  /** Emesso quando Krow raccoglie un oggetto dalla scena (`nascosto -> raccolto`). */
  'item:collected': {
    readonly item: InventoryItem;
    readonly playerView: PlayerItemView;
    readonly previousState: ItemState;
  };
  /** Emesso quando Krow esamina un oggetto per la prima volta. */
  'item:examined': {
    readonly item: InventoryItem;
    readonly playerView: PlayerItemView;
    readonly previousState: ItemState;
    readonly unlockedNote: string | null;
    readonly unlockedSuspect: SuspectId | null;
  };
  /** Emesso ogni volta che Krow presenta un oggetto a un sospettato. */
  'item:presented': {
    readonly item: InventoryItem;
    readonly playerView: PlayerItemView;
    readonly suspectId: SuspectId;
    readonly previousState: ItemState;
    /** True se è la prima volta che questo oggetto viene mostrato a questo sospettato. */
    readonly isFirstPresentationToSuspect: boolean;
    /** True se il sospettato coincide con `sospettato_collegato` (logica dialoghi). */
    readonly matchesLinkedSuspect: boolean;
  };
  /** Emesso su qualsiasi cambio effettivo del campo `stato`. */
  'item:stateChanged': {
    readonly item: InventoryItem;
    readonly previousState: ItemState;
    readonly newState: ItemState;
  };
  /** Emesso dopo un `deserialize()` o `reset()` per risincronizzare UI/Taccuino. */
  'inventory:synced': {
    readonly reason: 'loaded' | 'reset';
  };
}

export type InventoryEventName = keyof InventoryEventMap;
export type InventoryEventListener<K extends InventoryEventName> = (
  payload: InventoryEventMap[K]
) => void;

/** Formato JSON versionato per salvataggio e caricamento della partita. */
export interface SerializedInventoryState {
  readonly version: 1;
  readonly nextOrderCounter: number;
  readonly items: Record<string, ItemRuntimeState>;
}

// ----------------------------------------------------------------------------
// Type guards utili
// ----------------------------------------------------------------------------

/** Restituisce true se l'oggetto è un indizio (`prova_vera` o `depistaggio`). */
export function isClueItem<T extends ItemDefinition>(
  item: T
): item is Extract<T, { categoria: ClueCategory }> {
  return item.categoria === 'prova_vera' || item.categoria === 'depistaggio';
}

/** Restituisce true se l'oggetto è un oggetto di `utilita`. */
export function isUtilityItem<T extends ItemDefinition>(
  item: T
): item is Extract<T, { categoria: 'utilita' }> {
  return item.categoria === 'utilita';
}
