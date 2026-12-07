/**
 * ============================================================================
 * OMBRA SUL MOLO — Entry point pubblico del modulo Inventario
 * ============================================================================
 * Espone l'API pubblica del modulo `src/inventory/`, pronta per essere
 * importata dal motore di scena, dal sistema dialoghi e dal futuro modulo
 * `src/notebook/` (Taccuino di Krow).
 */

export {
  LOCATION_LABELS,
  SUSPECT_LABELS,
  isClueItem,
  isUtilityItem,
  type CharacterId,
  type ClueCategory,
  type ClueInventoryItem,
  type ClueItemDefinition,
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
  type ReadonlyItemRuntimeState,
  type SerializedInventoryState,
  type SuspectId,
  type TransitionErrorCode,
  type TransitionResult,
  type UtilityInventoryItem,
  type UtilityItemDefinition,
  type VisibleItemKind,
} from './types';

export {
  EXPECTED_CATALOG_SIZE,
  ITEM_CATALOG,
  validateItemCatalog,
  type ItemId,
} from './catalog';

export {
  InventoryManager,
  type InventoryManagerOptions,
} from './inventoryManager';
