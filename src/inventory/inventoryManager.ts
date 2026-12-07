/**
 * ============================================================================
 * OMBRA SUL MOLO — InventoryManager (stato, query, eventi e salvataggio)
 * ============================================================================
 * Gestisce il ciclo di vita runtime dei 28 oggetti separando:
 * 1. Catalogo statico immutabile (`ItemDefinition`)
 * 2. Stato mutabile della partita (`ItemRuntimeState`)
 * 3. Viste di lettura sicure (`InventoryItem` lato motore, `PlayerItemView`
 *    anti-spoiler lato UI e Taccuino di Krow)
 * 4. Bus eventi tipizzato per aggiornare in modo reattivo Taccuino, scene e UI
 * 5. Serializzazione/deserializzazione JSON versionata per Save/Load
 */

import { isSuspectId } from '../domain/characters';
import {
  EXPECTED_CATALOG_SIZE,
  ITEM_CATALOG,
  validateItemCatalog,
} from './catalog';
import {
  isClueItem,
  type ClueInventoryItem,
  type InventoryEventListener,
  type InventoryEventMap,
  type InventoryEventName,
  type InventoryItem,
  type InventoryStats,
  type ItemCategory,
  type ItemDefinition,
  type ItemRuntimeState,
  type ItemState,
  type LocationId,
  type PlayerItemView,
  type SerializedInventoryState,
  type SuspectId,
  type TransitionResult,
} from './types';

export interface InventoryManagerOptions {
  /** Catalogo personalizzato (default: `ITEM_CATALOG` da 28 oggetti). */
  readonly catalog?: readonly ItemDefinition[];
  /** Numero atteso di oggetti per la validazione (default: 28). */
  readonly expectedCatalogSize?: number;
  /**
   * Se `false`, impedisce di presentare oggetti di `utilita` ai sospettati.
   * Default: `true` (consente a Krow di mostrare qualunque oggetto raccolto,
   * lasciando al sistema di dialoghi la reazione contestuale).
   */
  readonly allowUtilityPresentation?: boolean;
}

const VALID_ITEM_STATES: ReadonlySet<string> = new Set<ItemState>([
  'nascosto',
  'raccolto',
  'esaminato',
  'presentato',
]);

/** Crea lo stato runtime iniziale di un oggetto ancora nascosto nella scena. */
function createInitialRuntimeState(): ItemRuntimeState {
  return {
    stato: 'nascosto',
    esaminato: false,
    presentato_a: [],
    ordine_raccolta: null,
  };
}

/**
 * Motore centrale dell'inventario di Krow.
 * Privo di dipendenze da framework grafici: può essere collegato a Phaser,
 * PixiJS, Three.js o a un layer UI React/HTML in un secondo momento.
 */
export class InventoryManager {
  private readonly definitions = new Map<string, ItemDefinition>();
  private readonly orderedIds: string[] = [];
  private readonly runtimeStates = new Map<string, ItemRuntimeState>();
  private readonly allowUtilityPresentation: boolean;
  private nextOrderCounter = 1;

  private readonly listeners = new Map<
    InventoryEventName,
    Set<(payload: unknown) => void>
  >();

  constructor(options: InventoryManagerOptions = {}) {
    const catalog = options.catalog ?? ITEM_CATALOG;
    const expectedSize =
      options.expectedCatalogSize ??
      (options.catalog ? options.catalog.length : EXPECTED_CATALOG_SIZE);

    validateItemCatalog(catalog, expectedSize);

    this.allowUtilityPresentation = options.allowUtilityPresentation ?? true;

    for (const def of catalog) {
      this.definitions.set(def.id, def);
      this.orderedIds.push(def.id);
      this.runtimeStates.set(def.id, createInitialRuntimeState());
    }
  }

  // ==========================================================================
  // 1. TRANSIZIONI DI STATO (mutazioni controllate)
  // ==========================================================================

  /**
   * Raccoglie un oggetto dalla scena (`nascosto -> raccolto`).
   * Operazione idempotente se l'oggetto è già stato raccolto.
   */
  public collectItem(id: string): TransitionResult {
    const found = this.resolveItem(id);
    if (!found) {
      return {
        ok: false,
        reason: 'ITEM_NOT_FOUND',
        message: `Oggetto "${id}" non trovato nel catalogo.`,
      };
    }

    const { def, runtime } = found;
    if (runtime.stato !== 'nascosto') {
      return {
        ok: true,
        item: this.buildSnapshot(def, runtime),
        changed: false,
      };
    }

    const previousState = runtime.stato;
    runtime.stato = 'raccolto';
    runtime.ordine_raccolta = this.nextOrderCounter++;

    const item = this.buildSnapshot(def, runtime);
    const playerView = this.buildPlayerView(def, runtime);

    this.emit('item:stateChanged', {
      item,
      previousState,
      newState: runtime.stato,
    });
    this.emit('item:collected', {
      item,
      playerView,
      previousState,
    });

    return { ok: true, item, changed: true };
  }

  /**
   * Esamina un oggetto già raccolto (`raccolto -> esaminato`).
   * Se l'oggetto era stato presentato subito (`raccolto -> presentato`),
   * sblocca comunque `esaminato = true` (e quindi `indizio_taccuino` e
   * `sospettato_collegato_visibile`) senza far regredire `stato`.
   */
  public examineItem(id: string): TransitionResult {
    const found = this.resolveItem(id);
    if (!found) {
      return {
        ok: false,
        reason: 'ITEM_NOT_FOUND',
        message: `Oggetto "${id}" non trovato nel catalogo.`,
      };
    }

    const { def, runtime } = found;
    if (runtime.stato === 'nascosto') {
      return {
        ok: false,
        reason: 'ITEM_HIDDEN',
        message: `Impossibile esaminare "${def.nome}": l'oggetto è ancora nascosto nella scena.`,
      };
    }

    if (runtime.esaminato) {
      return {
        ok: true,
        item: this.buildSnapshot(def, runtime),
        changed: false,
      };
    }

    const previousState = runtime.stato;
    runtime.esaminato = true;

    let stateChanged = false;
    if (runtime.stato === 'raccolto') {
      runtime.stato = 'esaminato';
      stateChanged = true;
    }

    const item = this.buildSnapshot(def, runtime);
    const playerView = this.buildPlayerView(def, runtime);

    if (stateChanged) {
      this.emit('item:stateChanged', {
        item,
        previousState,
        newState: runtime.stato,
      });
    }

    this.emit('item:examined', {
      item,
      playerView,
      previousState,
      unlockedNote: isClueItem(def) ? def.indizio_taccuino : null,
      unlockedSuspect: isClueItem(def) ? def.sospettato_collegato : null,
    });

    return { ok: true, item, changed: true };
  }

  /**
   * Presenta un oggetto raccolto a un sospettato (`raccolto | esaminato | presentato -> presentato`).
   * Registra `suspectId` in `presentato_a` senza duplicati, consentendo di
   * mostrare lo stesso oggetto a più sospettati diversi durante gli interrogatori.
   */
  public presentItem(id: string, suspectId: SuspectId): TransitionResult {
    const found = this.resolveItem(id);
    if (!found) {
      return {
        ok: false,
        reason: 'ITEM_NOT_FOUND',
        message: `Oggetto "${id}" non trovato nel catalogo.`,
      };
    }

    const { def, runtime } = found;
    if (runtime.stato === 'nascosto') {
      return {
        ok: false,
        reason: 'ITEM_HIDDEN',
        message: `Impossibile presentare "${def.nome}": l'oggetto non è ancora nell'inventario di Krow.`,
      };
    }

    if (!this.allowUtilityPresentation && def.categoria === 'utilita') {
      return {
        ok: false,
        reason: 'UTILITY_NOT_PRESENTABLE',
        message: `L'oggetto di utilità "${def.nome}" non può essere presentato durante un interrogatorio.`,
      };
    }

    const previousState = runtime.stato;
    const isFirstPresentationToSuspect =
      !runtime.presentato_a.includes(suspectId);

    if (isFirstPresentationToSuspect) {
      runtime.presentato_a.push(suspectId);
    }

    const stateChanged = runtime.stato !== 'presentato';
    runtime.stato = 'presentato';

    const item = this.buildSnapshot(def, runtime);
    const playerView = this.buildPlayerView(def, runtime);
    const matchesLinkedSuspect =
      isClueItem(def) && def.sospettato_collegato === suspectId;

    if (stateChanged) {
      this.emit('item:stateChanged', {
        item,
        previousState,
        newState: runtime.stato,
      });
    }

    this.emit('item:presented', {
      item,
      playerView,
      suspectId,
      previousState,
      isFirstPresentationToSuspect,
      matchesLinkedSuspect,
    });

    return {
      ok: true,
      item,
      changed: stateChanged || isFirstPresentationToSuspect,
    };
  }

  /** Riporta tutti gli oggetti allo stato iniziale `nascosto` (nuova partita). */
  public reset(): void {
    this.nextOrderCounter = 1;
    for (const id of this.orderedIds) {
      this.runtimeStates.set(id, createInitialRuntimeState());
    }
    this.emit('inventory:synced', { reason: 'reset' });
  }

  // ==========================================================================
  // 2. QUERY DI SISTEMA (logica di gioco, scene, dialoghi, finali, debug)
  // ==========================================================================

  /** Restituisce lo snapshot completo di un oggetto tramite il suo ID. */
  public getItem(id: string): InventoryItem | undefined {
    const found = this.resolveItem(id);
    return found ? this.buildSnapshot(found.def, found.runtime) : undefined;
  }

  /** Restituisce tutti i 28 oggetti con il loro stato corrente. */
  public getAllItems(): InventoryItem[] {
    return this.orderedIds.map((id) => {
      const def = this.definitions.get(id)!;
      const runtime = this.runtimeStates.get(id)!;
      return this.buildSnapshot(def, runtime);
    });
  }

  /**
   * Restituisce tutti gli oggetti posseduti da Krow (`stato !== 'nascosto'`),
   * ordinati secondo l'ordine cronologico di raccolta.
   */
  public getCollectedItems(): InventoryItem[] {
    return this.getAllItems()
      .filter((item) => item.stato !== 'nascosto')
      .sort(
        (a, b) =>
          (a.ordine_raccolta ?? Number.MAX_SAFE_INTEGER) -
          (b.ordine_raccolta ?? Number.MAX_SAFE_INTEGER)
      );
  }

  /** Filtra gli oggetti per uno specifico stato (`nascosto`, `raccolto`, `esaminato`, `presentato`). */
  public getItemsByState(stato: ItemState): InventoryItem[] {
    return this.getAllItems().filter((item) => item.stato === stato);
  }

  /** Filtra gli oggetti per categoria di sistema (`prova_vera`, `depistaggio`, `utilita`). */
  public getItemsByCategory(categoria: ItemCategory): InventoryItem[] {
    return this.getAllItems().filter((item) => item.categoria === categoria);
  }

  /**
   * Restituisce gli oggetti associati a un luogo isometrico.
   * Con `{ onlyHidden: true }` indica esattamente gli hotspot ancora raccoglibili
   * quando Krow entra in quella scena.
   */
  public getItemsByLocation(
    luogo: LocationId,
    options?: { readonly onlyHidden?: boolean }
  ): InventoryItem[] {
    const onlyHidden = options?.onlyHidden ?? false;
    return this.getAllItems().filter(
      (item) =>
        item.luogo_iniziale === luogo &&
        (!onlyHidden || item.stato === 'nascosto')
    );
  }

  /**
   * Restituisce gli indizi collegati a un sospettato (sia `prova_vera` che `depistaggio`).
   * Con `{ onlyDiscovered: true }` include solo quelli già raccolti da Krow.
   */
  public getItemsBySuspect(
    suspectId: SuspectId,
    options?: { readonly onlyDiscovered?: boolean }
  ): ClueInventoryItem[] {
    const onlyDiscovered = options?.onlyDiscovered ?? false;
    return this.getAllItems().filter(
      (item): item is ClueInventoryItem =>
        isClueItem(item) &&
        item.sospettato_collegato === suspectId &&
        (!onlyDiscovered || item.stato !== 'nascosto')
    );
  }

  /** Restituisce tutti gli oggetti che Krow ha già mostrato a uno specifico sospettato. */
  public getItemsPresentedTo(suspectId: SuspectId): InventoryItem[] {
    return this.getCollectedItems().filter((item) =>
      item.presentato_a.includes(suspectId)
    );
  }

  /** Restituisce true se Krow possiede già l'oggetto (`stato !== 'nascosto'`). */
  public hasItem(id: string): boolean {
    const runtime = this.runtimeStates.get(id);
    return runtime !== undefined && runtime.stato !== 'nascosto';
  }

  /** Restituisce true se l'oggetto è già stato esaminato da Krow. */
  public isExamined(id: string): boolean {
    return this.runtimeStates.get(id)?.esaminato ?? false;
  }

  /** Restituisce true se l'oggetto è già stato mostrato al sospettato indicato. */
  public hasBeenPresentedTo(id: string, suspectId: SuspectId): boolean {
    return (
      this.runtimeStates.get(id)?.presentato_a.includes(suspectId) ?? false
    );
  }

  /** Restituisce statistiche aggregate utili per debug, HUD o calcolo dei finali. */
  public getStats(): InventoryStats {
    const perStato: Record<ItemState, number> = {
      nascosto: 0,
      raccolto: 0,
      esaminato: 0,
      presentato: 0,
    };
    const perCategoria: Record<ItemCategory, number> = {
      prova_vera: 0,
      depistaggio: 0,
      utilita: 0,
    };
    const raccoltiPerCategoria: Record<ItemCategory, number> = {
      prova_vera: 0,
      depistaggio: 0,
      utilita: 0,
    };

    let esaminatiTotali = 0;
    let indiziEsaminati = 0;

    for (const id of this.orderedIds) {
      const def = this.definitions.get(id)!;
      const rt = this.runtimeStates.get(id)!;

      perStato[rt.stato]++;
      perCategoria[def.categoria]++;

      if (rt.stato !== 'nascosto') {
        raccoltiPerCategoria[def.categoria]++;
      }
      if (rt.esaminato) {
        esaminatiTotali++;
        if (isClueItem(def)) {
          indiziEsaminati++;
        }
      }
    }

    return {
      totale: this.orderedIds.length,
      per_stato: perStato,
      per_categoria: perCategoria,
      raccolti_per_categoria: raccoltiPerCategoria,
      esaminati_totali: esaminatiTotali,
      indizi_esaminati: indiziEsaminati,
    };
  }

  // ==========================================================================
  // 3. QUERY ANTI-SPOILER (destinate a UI inventario e Taccuino di Krow)
  // ==========================================================================

  /**
   * Restituisce la vista sicura di un singolo oggetto (senza esporre
   * `prova_vera` vs `depistaggio` e bloccando i dettagli finché non è esaminato).
   */
  public getPlayerView(id: string): PlayerItemView | undefined {
    const found = this.resolveItem(id);
    return found ? this.buildPlayerView(found.def, found.runtime) : undefined;
  }

  /**
   * Restituisce tutti gli oggetti raccolti da Krow in formato anti-spoiler,
   * ordinati per ordine di raccolta.
   */
  public getPlayerInventory(): PlayerItemView[] {
    return this.getCollectedItems().map((item) => {
      const found = this.resolveItem(item.id)!;
      return this.buildPlayerView(found.def, found.runtime);
    });
  }

  /**
   * Restituisce solo gli oggetti investigativi raccolti (`prova_vera` + `depistaggio`)
   * in formato anti-spoiler (`tipo_visibile: 'indizio'`).
   * Esclude gli oggetti `utilita`, che restano solo nell'inventario di Krow.
   */
  public getNotebookClueViews(): PlayerItemView[] {
    return this.getCollectedItems()
      .filter((item) => isClueItem(item))
      .map((item) => {
        const found = this.resolveItem(item.id)!;
        return this.buildPlayerView(found.def, found.runtime);
      });
  }

  // ==========================================================================
  // 4. EVENT BUS TIPIZZATO (Observer pattern per Taccuino, scene e UI)
  // ==========================================================================

  /**
   * Registra un listener su un evento dell'inventario.
   * Restituisce una funzione di cleanup per rimuovere facilmente l'iscrizione.
   */
  public on<K extends InventoryEventName>(
    event: K,
    listener: InventoryEventListener<K>
  ): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    const wrapped = listener as (payload: unknown) => void;
    bucket.add(wrapped);

    return () => {
      this.off(event, listener);
    };
  }

  /** Rimuove un listener precedentemente registrato. */
  public off<K extends InventoryEventName>(
    event: K,
    listener: InventoryEventListener<K>
  ): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    bucket.delete(listener as (payload: unknown) => void);
  }

  /** Rimuove tutti i listener registrati (utile nei test o nel cambio scena). */
  public clearListeners(): void {
    this.listeners.clear();
  }

  private emit<K extends InventoryEventName>(
    event: K,
    payload: InventoryEventMap[K]
  ): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const listener of bucket) {
      (listener as InventoryEventListener<K>)(payload);
    }
  }

  // ==========================================================================
  // 5. PERSISTENZA (Save / Load JSON)
  // ==========================================================================

  /** Esporta lo stato runtime corrente in un oggetto serializzabile versionato. */
  public serialize(): SerializedInventoryState {
    const items: Record<string, ItemRuntimeState> = {};

    for (const id of this.orderedIds) {
      const rt = this.runtimeStates.get(id)!;
      items[id] = {
        stato: rt.stato,
        esaminato: rt.esaminato,
        presentato_a: [...rt.presentato_a],
        ordine_raccolta: rt.ordine_raccolta,
      };
    }

    return {
      version: 1,
      nextOrderCounter: this.nextOrderCounter,
      items,
    };
  }

  /** Serializza lo stato runtime direttamente in stringa JSON formattata. */
  public toJSON(): string {
    return JSON.stringify(this.serialize(), null, 2);
  }

  /**
   * Ripristina lo stato runtime da uno snapshot salvato.
   * Valida la versione e normalizza eventuali campi mancanti senza corrompere
   * gli oggetti del catalogo.
   */
  public deserialize(snapshot: SerializedInventoryState): void {
    if (
      !snapshot ||
      snapshot.version !== 1 ||
      !snapshot.items ||
      typeof snapshot.items !== 'object' ||
      Array.isArray(snapshot.items)
    ) {
      throw new Error(
        'Snapshot inventario non valido o versione di salvataggio non supportata.'
      );
    }

    const nextStates = new Map<string, ItemRuntimeState>();
    let maxOrder = 0;

    for (const id of this.orderedIds) {
      const saved = snapshot.items[id];
      if (!saved) {
        nextStates.set(id, createInitialRuntimeState());
        continue;
      }

      if (typeof saved !== 'object' || !VALID_ITEM_STATES.has(saved.stato)) {
        throw new Error(
          `Stato non valido "${String(saved?.stato)}" per l'oggetto "${id}" nel salvataggio.`
        );
      }

      const uniqueSuspects: SuspectId[] = [];
      if (Array.isArray(saved.presentato_a)) {
        for (const s of saved.presentato_a) {
          if (isSuspectId(s) && !uniqueSuspects.includes(s)) {
            uniqueSuspects.push(s);
          }
        }
      }

      const ordine =
        typeof saved.ordine_raccolta === 'number' && saved.ordine_raccolta > 0
          ? saved.ordine_raccolta
          : null;

      if (ordine !== null && ordine > maxOrder) {
        maxOrder = ordine;
      }

      nextStates.set(id, {
        stato: saved.stato,
        esaminato: Boolean(saved.esaminato || saved.stato === 'esaminato'),
        presentato_a: uniqueSuspects,
        ordine_raccolta: saved.stato === 'nascosto' ? null : ordine,
      });
    }

    // Commit atomico solo dopo la validazione completa dello snapshot.
    for (const [id, state] of nextStates) {
      this.runtimeStates.set(id, state);
    }

    this.nextOrderCounter = Math.max(
      typeof snapshot.nextOrderCounter === 'number'
        ? snapshot.nextOrderCounter
        : 1,
      maxOrder + 1
    );

    this.emit('inventory:synced', { reason: 'loaded' });
  }

  /** Carica lo stato runtime da una stringa JSON precedentemente generata da `toJSON()`. */
  public fromJSON(json: string): void {
    const parsed = JSON.parse(json) as SerializedInventoryState;
    this.deserialize(parsed);
  }

  // ==========================================================================
  // Helper privati
  // ==========================================================================

  private resolveItem(
    id: string
  ): { def: ItemDefinition; runtime: ItemRuntimeState } | undefined {
    const def = this.definitions.get(id);
    const runtime = this.runtimeStates.get(id);
    if (!def || !runtime) return undefined;
    return { def, runtime };
  }

  private buildSnapshot(
    def: ItemDefinition,
    runtime: ItemRuntimeState
  ): InventoryItem {
    const runtimeCopy = {
      stato: runtime.stato,
      esaminato: runtime.esaminato,
      presentato_a: [...runtime.presentato_a],
      ordine_raccolta: runtime.ordine_raccolta,
    };

    if (isClueItem(def)) {
      return { ...def, ...runtimeCopy };
    }
    return { ...def, ...runtimeCopy };
  }

  private buildPlayerView(
    def: ItemDefinition,
    runtime: ItemRuntimeState
  ): PlayerItemView {
    const clue = isClueItem(def);
    const revealed = clue && runtime.esaminato;

    return {
      id: def.id,
      nome: def.nome,
      tipo_visibile: clue ? 'indizio' : 'utilita',
      luogo_iniziale: def.luogo_iniziale,
      stato: runtime.stato,
      esaminato: runtime.esaminato,
      presentato_a: [...runtime.presentato_a],
      ordine_raccolta: runtime.ordine_raccolta,
      descrizione_visibile: runtime.esaminato
        ? def.descrizione_esame
        : def.descrizione_breve,
      sospettato_collegato_visibile: revealed ? def.sospettato_collegato : null,
      indizio_taccuino_visibile: revealed ? def.indizio_taccuino : null,
    };
  }
}
