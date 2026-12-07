/**
 * ============================================================================
 * OMBRA SUL MOLO — Entry point pubblico del modulo Taccuino di Krow
 * ============================================================================
 */

export {
  NotebookManager,
} from './notebookManager';

export {
  buildCanonicalLinkKey,
  createDefaultEntryMetadata,
  serializeNotebookState,
  validateNotebookSnapshot,
} from './serializer';

export type {
  DeductionLink,
  DeductionLinkType,
  DossierReactionSummary,
  InterrogationRecord,
  KrowEvaluation,
  NotebookEntry,
  NotebookEntryState,
  NotebookEntryUpdateReason,
  NotebookErrorCode,
  NotebookEventListener,
  NotebookEventMap,
  NotebookEventName,
  NotebookResult,
  NotebookStats,
  NotebookSyncReason,
  SerializedNotebookEntryMetadata,
  SerializedNotebookState,
  SuspectDossier,
} from './types';
