/**
 * ============================================================================
 * OMBRA SUL MOLO — Serializzazione e validazione del Taccuino di Krow
 * ============================================================================
 * Isola la logica di snapshot JSON, validazione difensiva e normalizzazione
 * dei collegamenti deduttivi, mantenendo `NotebookManager` snello e focalizzato
 * su eventi, query e mutazioni di dominio.
 */

import { isSuspectId, type SuspectId } from '../domain/characters';
import type {
  DeductionLink,
  DeductionLinkType,
  InterrogationRecord,
  KrowEvaluation,
  NotebookEntry,
  SerializedNotebookEntryMetadata,
  SerializedNotebookState,
} from './types';

const VALID_EVALUATIONS: ReadonlySet<string> = new Set<KrowEvaluation>([
  'da_valutare',
  'pista_valida',
  'smentito',
]);

const VALID_LINK_TYPES: ReadonlySet<string> = new Set<DeductionLinkType>([
  'conferma',
  'contraddizione',
  'correlato',
]);

/** Restituisce i metadati di default per una nuova scheda indizio del taccuino. */
export function createDefaultEntryMetadata(): SerializedNotebookEntryMetadata {
  return {
    valutazione_krow: 'da_valutare',
    reazioni_interrogatorio: {},
    nota_personale: '',
    letto: false,
  };
}

/**
 * Chiave canonica simmetrica per evitare duplicati `A <-> B` e `B <-> A`
 * dello stesso tipo di collegamento sulla bacheca di Krow.
 */
export function buildCanonicalLinkKey(
  fromItemId: string,
  toItemId: string,
  tipo: DeductionLinkType
): string {
  const first = fromItemId < toItemId ? fromItemId : toItemId;
  const second = fromItemId < toItemId ? toItemId : fromItemId;
  return `${first}::${second}::${tipo}`;
}

/** Clona in modo difensivo la mappa delle reazioni di interrogatorio. */
export function cloneInterrogationMap(
  source: Readonly<Partial<Record<SuspectId, InterrogationRecord>>>
): Partial<Record<SuspectId, InterrogationRecord>> {
  const copy: Partial<Record<SuspectId, InterrogationRecord>> = {};
  for (const key of Object.keys(source)) {
    if (!isSuspectId(key)) continue;
    const record = source[key];
    if (!record) continue;
    copy[key] = {
      suspectId: key,
      reazione: record.reazione,
      numero_presentazioni: record.numero_presentazioni,
    };
  }
  return copy;
}

/** Esporta lo stato corrente del Taccuino nello snapshot compatto `version: 1`. */
export function serializeNotebookState(
  entries: Iterable<NotebookEntry>,
  links: Iterable<DeductionLink>
): SerializedNotebookState {
  const serializedEntries: Record<string, SerializedNotebookEntryMetadata> = {};

  for (const entry of entries) {
    serializedEntries[entry.itemId] = {
      valutazione_krow: entry.valutazione_krow,
      reazioni_interrogatorio: cloneInterrogationMap(
        entry.reazioni_interrogatorio
      ),
      nota_personale: entry.nota_personale,
      letto: entry.letto,
    };
  }

  const serializedLinks: DeductionLink[] = [];
  for (const link of links) {
    serializedLinks.push({
      id: link.id,
      fromItemId: link.fromItemId,
      toItemId: link.toItemId,
      tipo: link.tipo,
      nota: link.nota,
    });
  }

  return {
    version: 1,
    entries: serializedEntries,
    links: serializedLinks,
  };
}

/**
 * Valida e normalizza uno snapshot deserializzato (da JSON o da memoria).
 * Scarta chiavi sospettati non valide e deduplica eventuali collegamenti ripetuti.
 */
export function validateNotebookSnapshot(
  snapshot: SerializedNotebookState
): SerializedNotebookState {
  if (
    !snapshot ||
    snapshot.version !== 1 ||
    typeof snapshot.entries !== 'object' ||
    snapshot.entries === null ||
    Array.isArray(snapshot.entries) ||
    !Array.isArray(snapshot.links)
  ) {
    throw new Error(
      'Snapshot del Taccuino non valido o versione di salvataggio non supportata.'
    );
  }

  const cleanEntries: Record<string, SerializedNotebookEntryMetadata> = {};

  for (const [itemId, rawMeta] of Object.entries(snapshot.entries)) {
    if (!rawMeta || typeof rawMeta !== 'object') continue;

    if (!VALID_EVALUATIONS.has(rawMeta.valutazione_krow)) {
      throw new Error(
        `Valutazione Krow non valida "${String(rawMeta.valutazione_krow)}" per l'indizio "${itemId}".`
      );
    }

    const cleanReactions: Partial<Record<SuspectId, InterrogationRecord>> = {};
    if (
      rawMeta.reazioni_interrogatorio &&
      typeof rawMeta.reazioni_interrogatorio === 'object'
    ) {
      for (const [suspectKey, rawRecord] of Object.entries(
        rawMeta.reazioni_interrogatorio
      )) {
        if (!isSuspectId(suspectKey) || !rawRecord) continue;
        cleanReactions[suspectKey] = {
          suspectId: suspectKey,
          reazione:
            typeof rawRecord.reazione === 'string' ? rawRecord.reazione : null,
          numero_presentazioni:
            typeof rawRecord.numero_presentazioni === 'number' &&
            rawRecord.numero_presentazioni >= 1
              ? Math.floor(rawRecord.numero_presentazioni)
              : 1,
        };
      }
    }

    cleanEntries[itemId] = {
      valutazione_krow: rawMeta.valutazione_krow,
      reazioni_interrogatorio: cleanReactions,
      nota_personale:
        typeof rawMeta.nota_personale === 'string'
          ? rawMeta.nota_personale
          : '',
      letto: Boolean(rawMeta.letto),
    };
  }

  const seenLinkKeys = new Set<string>();
  const cleanLinks: DeductionLink[] = [];

  for (const rawLink of snapshot.links) {
    if (
      !rawLink ||
      typeof rawLink.id !== 'string' ||
      typeof rawLink.fromItemId !== 'string' ||
      typeof rawLink.toItemId !== 'string' ||
      rawLink.fromItemId === rawLink.toItemId ||
      !VALID_LINK_TYPES.has(rawLink.tipo)
    ) {
      continue;
    }

    const canonicalKey = buildCanonicalLinkKey(
      rawLink.fromItemId,
      rawLink.toItemId,
      rawLink.tipo
    );
    if (seenLinkKeys.has(canonicalKey)) continue;
    seenLinkKeys.add(canonicalKey);

    cleanLinks.push({
      id: rawLink.id,
      fromItemId: rawLink.fromItemId,
      toItemId: rawLink.toItemId,
      tipo: rawLink.tipo,
      nota: typeof rawLink.nota === 'string' ? rawLink.nota : '',
    });
  }

  return {
    version: 1,
    entries: cleanEntries,
    links: cleanLinks,
  };
}
