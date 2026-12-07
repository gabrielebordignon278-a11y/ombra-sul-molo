/**
 * ============================================================================
 * OMBRA SUL MOLO — NotebookManager (Taccuino di Krow)
 * ============================================================================
 * Osserva in modo unidirezionale `InventoryManager` tramite i suoi 4 eventi
 * (`item:collected`, `item:examined`, `item:presented`, `inventory:synced`)
 * e mantiene lo stato investigativo proprio di Krow:
 * - Schede indizio anti-spoiler (escludendo automaticamente le `utilita`)
 * - Valutazioni soggettive (`da_valutare`, `pista_valida`, `smentito`)
 * - Storico delle presentazioni e reazioni dialogiche per ciascuno dei 13 NPC
 * - Collegamenti deduttivi tra indizi e Dossier derivati per personaggio
 * - Serializzazione JSON + riallineamento deterministico su Save/Load
 */

import {
  getCharacterProfile,
  SUSPECT_IDS,
  type SuspectId,
} from '../domain/characters';
import type { InventoryManager } from '../inventory/inventoryManager';
import type {
  InventoryEventMap,
  LocationId,
  PlayerItemView,
} from '../inventory/types';
import {
  buildCanonicalLinkKey,
  cloneInterrogationMap,
  createDefaultEntryMetadata,
  serializeNotebookState,
  validateNotebookSnapshot,
} from './serializer';
import type {
  DeductionLink,
  DeductionLinkType,
  DossierReactionSummary,
  InterrogationRecord,
  KrowEvaluation,
  NotebookEntry,
  NotebookEntryState,
  NotebookEventListener,
  NotebookEventMap,
  NotebookEventName,
  NotebookResult,
  NotebookStats,
  SerializedNotebookState,
  SuspectDossier,
} from './types';

/** Rappresentazione interna mutabile di una voce del taccuino. */
interface MutableNotebookEntry {
  itemId: string;
  titolo: string;
  luogo_ritrovamento: LocationId;
  ordine_scoperta: number;
  stato_indizio: NotebookEntryState;
  esaminato: boolean;
  sospettato_collegato: SuspectId | null;
  appunto_esame: string | null;
  valutazione_krow: KrowEvaluation;
  reazioni_interrogatorio: Partial<Record<SuspectId, InterrogationRecord>>;
  nota_personale: string;
  letto: boolean;
}

/** Deriva lo stato lato taccuino dalla vista anti-spoiler dell'inventario. */
function mapViewToEntryState(view: PlayerItemView): NotebookEntryState {
  if (view.stato === 'presentato') return 'presentato';
  if (view.esaminato || view.stato === 'esaminato') return 'esaminato';
  return 'da_esaminare';
}

/**
 * Motore logico del Taccuino di Krow (privo di dipendenze grafiche).
 * Dipende da `InventoryManager` in sola lettura; l'inventario non conosce
 * l'esistenza del Taccuino.
 */
export class NotebookManager {
  private readonly inventory: InventoryManager;
  private readonly entries = new Map<string, MutableNotebookEntry>();
  private readonly links = new Map<string, DeductionLink>();
  private readonly inventoryUnsubscribers: Array<() => void> = [];
  private readonly listeners = new Map<
    NotebookEventName,
    Set<(payload: unknown) => void>
  >();

  private nextLinkCounter = 1;
  private disposed = false;

  /**
   * Mantiene temporaneamente l'ultimo snapshot caricato via `deserialize()`
   * così che, se `inventory.deserialize()` viene chiamato subito dopo
   * (ordine inverso di caricamento), il riallineamento ripristini comunque
   * tutti i metadati e collegamenti salvati del taccuino.
   */
  private pendingLoadedSnapshot: SerializedNotebookState | null = null;

  constructor(inventory: InventoryManager) {
    this.inventory = inventory;

    // Allineamento iniziale nel caso l'inventario abbia già indizi raccolti.
    this.reconcileWithInventoryViews(
      this.inventory.getNotebookClueViews(),
      null
    );

    // Sottoscrizione unidirezionale ai 4 eventi dell'inventario.
    this.inventoryUnsubscribers.push(
      this.inventory.on('item:collected', (payload) =>
        this.handleItemCollected(payload)
      ),
      this.inventory.on('item:examined', (payload) =>
        this.handleItemExamined(payload)
      ),
      this.inventory.on('item:presented', (payload) =>
        this.handleItemPresented(payload)
      ),
      this.inventory.on('inventory:synced', (payload) =>
        this.handleInventorySynced(payload)
      )
    );
  }

  /**
   * Rimuove tutte le sottoscrizioni verso `InventoryManager` e pulisce i
   * listener interni (da chiamare alla distruzione della sessione di gioco).
   */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const unsubscribe of this.inventoryUnsubscribers) {
      unsubscribe();
    }
    this.inventoryUnsubscribers.length = 0;
    this.listeners.clear();
  }

  // ==========================================================================
  // 1. MUTAZIONI LATO KROW / SISTEMA DIALOGHI
  // ==========================================================================

  /** Imposta la valutazione soggettiva di Krow su un indizio (`pista_valida`, `smentito`, `da_valutare`). */
  public setEvaluation(
    itemId: string,
    valutazione: KrowEvaluation
  ): NotebookResult<NotebookEntry> {
    this.pendingLoadedSnapshot = null;
    const entry = this.entries.get(itemId);
    if (!entry) {
      return {
        ok: false,
        reason: 'ENTRY_NOT_FOUND',
        message: `Nessuna voce nel Taccuino per l'indizio "${itemId}".`,
      };
    }

    if (entry.valutazione_krow === valutazione) {
      return { ok: true, data: this.toSnapshot(entry), changed: false };
    }

    entry.valutazione_krow = valutazione;
    const snapshot = this.toSnapshot(entry);
    this.emit('notebook:entryUpdated', { entry: snapshot, reason: 'evaluation' });

    return { ok: true, data: snapshot, changed: true };
  }

  /** Aggiorna la nota personale libera annotata dal giocatore su un indizio. */
  public setPersonalNote(
    itemId: string,
    nota: string
  ): NotebookResult<NotebookEntry> {
    this.pendingLoadedSnapshot = null;
    const entry = this.entries.get(itemId);
    if (!entry) {
      return {
        ok: false,
        reason: 'ENTRY_NOT_FOUND',
        message: `Nessuna voce nel Taccuino per l'indizio "${itemId}".`,
      };
    }

    if (entry.nota_personale === nota) {
      return { ok: true, data: this.toSnapshot(entry), changed: false };
    }

    entry.nota_personale = nota;
    const snapshot = this.toSnapshot(entry);
    this.emit('notebook:entryUpdated', { entry: snapshot, reason: 'note' });

    return { ok: true, data: snapshot, changed: true };
  }

  /** Segna una voce come letta (es. quando il giocatore la apre nella futura UI). */
  public markAsRead(itemId: string): NotebookResult<NotebookEntry> {
    this.pendingLoadedSnapshot = null;
    const entry = this.entries.get(itemId);
    if (!entry) {
      return {
        ok: false,
        reason: 'ENTRY_NOT_FOUND',
        message: `Nessuna voce nel Taccuino per l'indizio "${itemId}".`,
      };
    }

    if (entry.letto) {
      return { ok: true, data: this.toSnapshot(entry), changed: false };
    }

    entry.letto = true;
    const snapshot = this.toSnapshot(entry);
    this.emit('notebook:entryUpdated', { entry: snapshot, reason: 'read' });

    return { ok: true, data: snapshot, changed: true };
  }

  /**
   * Registra o aggiorna il riassunto della reazione di un sospettato dopo
   * un interrogatorio (chiamato dal futuro sistema dialoghi).
   */
  public recordInterrogationReaction(
    itemId: string,
    suspectId: SuspectId,
    reazione: string
  ): NotebookResult<NotebookEntry> {
    this.pendingLoadedSnapshot = null;
    const entry = this.entries.get(itemId);
    if (!entry) {
      return {
        ok: false,
        reason: 'ENTRY_NOT_FOUND',
        message: `Nessuna voce nel Taccuino per l'indizio "${itemId}".`,
      };
    }

    const existing = entry.reazioni_interrogatorio[suspectId];
    if (existing && existing.reazione === reazione) {
      return { ok: true, data: this.toSnapshot(entry), changed: false };
    }

    entry.reazioni_interrogatorio[suspectId] = {
      suspectId,
      reazione,
      numero_presentazioni: existing ? existing.numero_presentazioni : 1,
    };
    entry.letto = false;

    const snapshot = this.toSnapshot(entry);
    this.emit('notebook:entryUpdated', { entry: snapshot, reason: 'reaction' });

    return { ok: true, data: snapshot, changed: true };
  }

  /**
   * Crea un collegamento deduttivo tra due indizi già presenti nel Taccuino.
   * Impedisce auto-collegamenti e duplicati simmetrici (`A <-> B` e `B <-> A`).
   */
  public addDeductionLink(
    fromItemId: string,
    toItemId: string,
    tipo: DeductionLinkType,
    nota = ''
  ): NotebookResult<DeductionLink> {
    this.pendingLoadedSnapshot = null;

    if (fromItemId === toItemId) {
      return {
        ok: false,
        reason: 'SELF_LINK_NOT_ALLOWED',
        message: 'Un indizio non può essere collegato a se stesso.',
      };
    }

    if (!this.entries.has(fromItemId)) {
      return {
        ok: false,
        reason: 'ENTRY_NOT_FOUND',
        message: `Indizio di partenza "${fromItemId}" non presente nel Taccuino.`,
      };
    }

    if (!this.entries.has(toItemId)) {
      return {
        ok: false,
        reason: 'ENTRY_NOT_FOUND',
        message: `Indizio di destinazione "${toItemId}" non presente nel Taccuino.`,
      };
    }

    const candidateKey = buildCanonicalLinkKey(fromItemId, toItemId, tipo);
    for (const existing of this.links.values()) {
      if (
        buildCanonicalLinkKey(
          existing.fromItemId,
          existing.toItemId,
          existing.tipo
        ) === candidateKey
      ) {
        return {
          ok: false,
          reason: 'DUPLICATE_LINK',
          message: `Esiste già un collegamento "${tipo}" tra "${fromItemId}" e "${toItemId}".`,
        };
      }
    }

    const link: DeductionLink = {
      id: `link_${this.nextLinkCounter++}`,
      fromItemId,
      toItemId,
      tipo,
      nota,
    };

    this.links.set(link.id, link);
    this.emit('notebook:linkAdded', { link: { ...link } });

    return { ok: true, data: { ...link }, changed: true };
  }

  /** Rimuove un collegamento deduttivo tramite il suo ID. */
  public removeDeductionLink(linkId: string): NotebookResult<DeductionLink> {
    this.pendingLoadedSnapshot = null;
    const existing = this.links.get(linkId);
    if (!existing) {
      return {
        ok: false,
        reason: 'LINK_NOT_FOUND',
        message: `Collegamento deduttivo "${linkId}" non trovato.`,
      };
    }

    this.links.delete(linkId);
    const snapshot = { ...existing };
    this.emit('notebook:linkRemoved', { link: snapshot });

    return { ok: true, data: snapshot, changed: true };
  }

  // ==========================================================================
  // 2. QUERY DI LETTURA (voci, dossier sospettati, collegamenti, statistiche)
  // ==========================================================================

  /** Restituisce la scheda di un singolo indizio nel Taccuino. */
  public getEntry(itemId: string): NotebookEntry | undefined {
    const entry = this.entries.get(itemId);
    return entry ? this.toSnapshot(entry) : undefined;
  }

  /** Restituisce tutte le voci del Taccuino ordinate per ordine di scoperta. */
  public getAllEntries(): NotebookEntry[] {
    return Array.from(this.entries.values())
      .map((entry) => this.toSnapshot(entry))
      .sort((a, b) => a.ordine_scoperta - b.ordine_scoperta);
  }

  /**
   * Restituisce gli indizi già esaminati che risultano collegati a uno specifico
   * sospettato (anti-spoiler: gli indizi non esaminati hanno `sospettato_collegato: null`).
   */
  public getEntriesBySuspect(suspectId: SuspectId): NotebookEntry[] {
    return this.getAllEntries().filter(
      (entry) => entry.sospettato_collegato === suspectId
    );
  }

  /** Filtra le voci in base alla valutazione soggettiva assegnata da Krow. */
  public getEntriesByEvaluation(valutazione: KrowEvaluation): NotebookEntry[] {
    return this.getAllEntries().filter(
      (entry) => entry.valutazione_krow === valutazione
    );
  }

  /** Restituisce le voci nuove o aggiornate non ancora lette dal giocatore. */
  public getUnreadEntries(): NotebookEntry[] {
    return this.getAllEntries().filter((entry) => !entry.letto);
  }

  /** Restituisce tutti i collegamenti deduttivi che coinvolgono un determinato indizio. */
  public getLinksForItem(itemId: string): DeductionLink[] {
    return this.getAllLinks().filter(
      (link) => link.fromItemId === itemId || link.toItemId === itemId
    );
  }

  /** Restituisce tutti i collegamenti deduttivi presenti sulla bacheca di Krow. */
  public getAllLinks(): DeductionLink[] {
    return Array.from(this.links.values()).map((link) => ({ ...link }));
  }

  /**
   * Costruisce il dossier aggregato per uno dei 13 NPC del cast:
   * indizi collegati (già esaminati), indizi presentati, reazioni raccolte
   * e riepilogo delle valutazioni di Krow.
   */
  public getSuspectDossier(suspectId: SuspectId): SuspectDossier {
    const allEntries = this.getAllEntries();
    const indiziCollegati: NotebookEntry[] = [];
    const indiziPresentati: NotebookEntry[] = [];
    const reazioniRaccolte: DossierReactionSummary[] = [];

    let pisteValide = 0;
    let pisteSmentite = 0;
    let pisteDaValutare = 0;

    for (const entry of allEntries) {
      if (entry.sospettato_collegato === suspectId) {
        indiziCollegati.push(entry);
        if (entry.valutazione_krow === 'pista_valida') pisteValide++;
        else if (entry.valutazione_krow === 'smentito') pisteSmentite++;
        else pisteDaValutare++;
      }

      const reaction = entry.reazioni_interrogatorio[suspectId];
      if (reaction) {
        indiziPresentati.push(entry);
        reazioniRaccolte.push({
          itemId: entry.itemId,
          titolo: entry.titolo,
          record: { ...reaction },
        });
      }
    }

    return {
      profile: getCharacterProfile(suspectId),
      indizi_collegati: indiziCollegati,
      indizi_presentati: indiziPresentati,
      reazioni_raccolte: reazioniRaccolte,
      piste_valide: pisteValide,
      piste_smentite: pisteSmentite,
      piste_da_valutare: pisteDaValutare,
    };
  }

  /** Restituisce i dossier di tutti i 13 NPC del cast nell'ordine canonico. */
  public getAllSuspectDossiers(): SuspectDossier[] {
    return SUSPECT_IDS.map((suspectId) => this.getSuspectDossier(suspectId));
  }

  /** Restituisce statistiche aggregate sullo stato del Taccuino. */
  public getStats(): NotebookStats {
    const perStato: Record<NotebookEntryState, number> = {
      da_esaminare: 0,
      esaminato: 0,
      presentato: 0,
    };
    const perValutazione: Record<KrowEvaluation, number> = {
      da_valutare: 0,
      pista_valida: 0,
      smentito: 0,
    };
    const suspectsWithClues = new Set<SuspectId>();
    let nonLette = 0;

    for (const entry of this.entries.values()) {
      perStato[entry.stato_indizio]++;
      perValutazione[entry.valutazione_krow]++;
      if (!entry.letto) nonLette++;
      if (entry.sospettato_collegato !== null) {
        suspectsWithClues.add(entry.sospettato_collegato);
      }
    }

    return {
      totale_voci: this.entries.size,
      non_lette: nonLette,
      per_stato: perStato,
      per_valutazione: perValutazione,
      totale_collegamenti: this.links.size,
      sospettati_con_indizi: suspectsWithClues.size,
    };
  }

  // ==========================================================================
  // 3. EVENT BUS TIPIZZATO DEL TACCUINO (verso futura UI / HUD)
  // ==========================================================================

  /** Registra un listener sugli eventi del Taccuino e restituisce `unsubscribe`. */
  public on<K extends NotebookEventName>(
    event: K,
    listener: NotebookEventListener<K>
  ): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    bucket.add(listener as (payload: unknown) => void);
    return () => {
      this.off(event, listener);
    };
  }

  /** Rimuove un listener registrato sugli eventi del Taccuino. */
  public off<K extends NotebookEventName>(
    event: K,
    listener: NotebookEventListener<K>
  ): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    bucket.delete(listener as (payload: unknown) => void);
  }

  private emit<K extends NotebookEventName>(
    event: K,
    payload: NotebookEventMap[K]
  ): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const listener of bucket) {
      (listener as NotebookEventListener<K>)(payload);
    }
  }

  // ==========================================================================
  // 4. PERSISTENZA E RIALLINEAMENTO CON INVENTORYMANAGER
  // ==========================================================================

  /** Esporta lo stato esclusivo del Taccuino in uno snapshot versionato (`version: 1`). */
  public serialize(): SerializedNotebookState {
    return serializeNotebookState(
      Array.from(this.entries.values()).map((entry) => this.toSnapshot(entry)),
      this.links.values()
    );
  }

  /** Serializza lo stato del Taccuino direttamente in stringa JSON formattata. */
  public toJSON(): string {
    return JSON.stringify(this.serialize(), null, 2);
  }

  /**
   * Ripristina lo stato del Taccuino da uno snapshot salvato, riallineandolo
   * immediatamente con `InventoryManager`.
   *
   * Funziona correttamente sia se chiamato DOPO `inventory.deserialize()`
   * sia se chiamato PRIMA (in tal caso conserva `pendingLoadedSnapshot` fino
   * al successivo evento `inventory:synced`).
   */
  public deserialize(snapshot: SerializedNotebookState): void {
    const validated = validateNotebookSnapshot(snapshot);
    this.pendingLoadedSnapshot = validated;

    this.reconcileWithInventoryViews(
      this.inventory.getNotebookClueViews(),
      validated
    );

    this.emit('notebook:synced', { reason: 'deserialized' });
  }

  /** Carica lo stato del Taccuino da una stringa JSON prodotta da `toJSON()`. */
  public fromJSON(json: string): void {
    const parsed = JSON.parse(json) as SerializedNotebookState;
    this.deserialize(parsed);
  }

  /**
   * Riallinea manualmente o reattivamente il Taccuino rispetto allo stato
   * corrente di `InventoryManager` (fonte di verità sugli indizi scoperti).
   */
  public syncWithInventory(reason: 'loaded' | 'reset'): void {
    if (reason === 'reset') {
      this.pendingLoadedSnapshot = null;
      this.entries.clear();
      this.links.clear();
      this.nextLinkCounter = 1;
      this.emit('notebook:synced', { reason: 'reset' });
      return;
    }

    const sourceSnapshot = this.pendingLoadedSnapshot ?? this.serialize();
    this.pendingLoadedSnapshot = null;

    this.reconcileWithInventoryViews(
      this.inventory.getNotebookClueViews(),
      sourceSnapshot
    );
    this.emit('notebook:synced', { reason: 'loaded' });
  }

  // ==========================================================================
  // 5. HANDLER DEGLI EVENTI DI INVENTORYMANAGER
  // ==========================================================================

  private handleItemCollected(
    payload: InventoryEventMap['item:collected']
  ): void {
    this.pendingLoadedSnapshot = null;
    const { playerView } = payload;

    // Le utilità restano solo nell'inventario e non sporcano il Taccuino.
    if (playerView.tipo_visibile !== 'indizio') return;
    if (this.entries.has(playerView.id)) return;

    const entry = this.createEntryFromView(
      playerView,
      createDefaultEntryMetadata()
    );
    this.entries.set(entry.itemId, entry);
    this.emit('notebook:entryAdded', { entry: this.toSnapshot(entry) });
  }

  private handleItemExamined(
    payload: InventoryEventMap['item:examined']
  ): void {
    this.pendingLoadedSnapshot = null;
    const { playerView, unlockedNote, unlockedSuspect } = payload;

    if (playerView.tipo_visibile !== 'indizio') return;

    let entry = this.entries.get(playerView.id);
    if (!entry) {
      entry = this.createEntryFromView(
        playerView,
        createDefaultEntryMetadata()
      );
      this.entries.set(entry.itemId, entry);
    }

    entry.esaminato = true;
    entry.stato_indizio = mapViewToEntryState(playerView);
    entry.appunto_esame = unlockedNote;
    entry.sospettato_collegato = unlockedSuspect;
    entry.letto = false;

    this.emit('notebook:entryUpdated', {
      entry: this.toSnapshot(entry),
      reason: 'examined',
    });
  }

  private handleItemPresented(
    payload: InventoryEventMap['item:presented']
  ): void {
    this.pendingLoadedSnapshot = null;
    const { playerView, suspectId } = payload;

    if (playerView.tipo_visibile !== 'indizio') return;

    let entry = this.entries.get(playerView.id);
    if (!entry) {
      entry = this.createEntryFromView(
        playerView,
        createDefaultEntryMetadata()
      );
      this.entries.set(entry.itemId, entry);
    }

    entry.stato_indizio = 'presentato';
    const existing = entry.reazioni_interrogatorio[suspectId];
    entry.reazioni_interrogatorio[suspectId] = {
      suspectId,
      reazione: existing ? existing.reazione : null,
      numero_presentazioni: existing ? existing.numero_presentazioni + 1 : 1,
    };

    this.emit('notebook:entryUpdated', {
      entry: this.toSnapshot(entry),
      reason: 'presented',
    });
  }

  private handleInventorySynced(
    payload: InventoryEventMap['inventory:synced']
  ): void {
    this.syncWithInventory(payload.reason);
  }

  // ==========================================================================
  // Helper interni di riconciliazione e snapshot
  // ==========================================================================

  private reconcileWithInventoryViews(
    views: readonly PlayerItemView[],
    sourceSnapshot: SerializedNotebookState | null
  ): void {
    const nextEntries = new Map<string, MutableNotebookEntry>();

    for (const view of views) {
      if (view.tipo_visibile !== 'indizio') continue;
      const savedMeta =
        sourceSnapshot?.entries[view.id] ?? createDefaultEntryMetadata();
      const entry = this.createEntryFromView(view, savedMeta);

      // Garantisce che ogni sospettato già presente in `view.presentato_a`
      // abbia almeno uno slot di presentazione nel taccuino.
      for (const suspectId of view.presentato_a) {
        if (!entry.reazioni_interrogatorio[suspectId]) {
          entry.reazioni_interrogatorio[suspectId] = {
            suspectId,
            reazione: null,
            numero_presentazioni: 1,
          };
        }
      }

      nextEntries.set(entry.itemId, entry);
    }

    this.entries.clear();
    for (const [id, entry] of nextEntries) {
      this.entries.set(id, entry);
    }

    // Ricostruisce i link potando quelli riferiti a indizi tornati nascosti.
    this.links.clear();
    let maxLinkNumber = 0;

    if (sourceSnapshot) {
      const seenKeys = new Set<string>();
      for (const link of sourceSnapshot.links) {
        if (
          !this.entries.has(link.fromItemId) ||
          !this.entries.has(link.toItemId)
        ) {
          continue;
        }
        const canonical = buildCanonicalLinkKey(
          link.fromItemId,
          link.toItemId,
          link.tipo
        );
        if (seenKeys.has(canonical)) continue;
        seenKeys.add(canonical);

        this.links.set(link.id, { ...link });

        const match = /^link_(\d+)$/.exec(link.id);
        if (match && match[1]) {
          const parsedNum = Number(match[1]);
          if (parsedNum > maxLinkNumber) maxLinkNumber = parsedNum;
        }
      }
    }

    this.nextLinkCounter = Math.max(this.nextLinkCounter, maxLinkNumber + 1);
  }

  private createEntryFromView(
    view: PlayerItemView,
    meta: ReturnType<typeof createDefaultEntryMetadata>
  ): MutableNotebookEntry {
    return {
      itemId: view.id,
      titolo: view.nome,
      luogo_ritrovamento: view.luogo_iniziale,
      ordine_scoperta: view.ordine_raccolta ?? this.entries.size + 1,
      stato_indizio: mapViewToEntryState(view),
      esaminato: view.esaminato,
      sospettato_collegato: view.sospettato_collegato_visibile,
      appunto_esame: view.indizio_taccuino_visibile,
      valutazione_krow: meta.valutazione_krow,
      reazioni_interrogatorio: cloneInterrogationMap(
        meta.reazioni_interrogatorio
      ),
      nota_personale: meta.nota_personale,
      letto: meta.letto,
    };
  }

  private toSnapshot(entry: MutableNotebookEntry): NotebookEntry {
    return {
      itemId: entry.itemId,
      titolo: entry.titolo,
      luogo_ritrovamento: entry.luogo_ritrovamento,
      ordine_scoperta: entry.ordine_scoperta,
      stato_indizio: entry.stato_indizio,
      esaminato: entry.esaminato,
      sospettato_collegato: entry.sospettato_collegato,
      appunto_esame: entry.appunto_esame,
      valutazione_krow: entry.valutazione_krow,
      reazioni_interrogatorio: cloneInterrogationMap(
        entry.reazioni_interrogatorio
      ),
      nota_personale: entry.nota_personale,
      letto: entry.letto,
    };
  }
}
