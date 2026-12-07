/**
 * ============================================================================
 * OMBRA SUL MOLO — CaseResolver (Motore dell'Accusa Finale)
 * ============================================================================
 * Valuta la solidità dell'accusa presentata da Krow all'Ispettore Grugno
 * incrociando in sola lettura:
 * - la verità isolata del caso (`CaseTruthConfig`)
 * - lo stato effettivo delle prove (`InventoryManager`)
 * - le deduzioni, valutazioni e interrogatori (`NotebookManager`)
 *
 * Garanzie architetturali:
 * - Zero spoiler durante l'indagine: `truth` è privata e `canAttemptAccusation()`
 *   legge solo `PlayerItemView`.
 * - Zero mutazioni su inventario o taccuino: valutazione pura e deterministica.
 */

import {
  isSuspectId,
  SUSPECT_LABELS,
  type SuspectId,
} from '../domain/characters';
import type { InventoryManager } from '../inventory/inventoryManager';
import { isClueItem, type ClueInventoryItem } from '../inventory/types';
import type { NotebookManager } from '../notebook/notebookManager';
import type { DeductionLink } from '../notebook/types';
import { DEFAULT_CASE_TRUTH } from './defaultCaseTruth';
import type {
  AccusationPayload,
  AccusationReadiness,
  AccusationReport,
  CaseResolutionResult,
  CaseTruthConfig,
  EndingTier,
  ScoreBreakdown,
} from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function deduplicateStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const v of values) {
    if (!seen.has(v)) {
      seen.add(v);
      result.push(v);
    }
  }
  return result;
}

/** Valida strutturalmente la `CaseTruthConfig` al momento della costruzione. */
function validateCaseTruth(truth: CaseTruthConfig): void {
  if (!isSuspectId(truth.colpevole_principale)) {
    throw new Error(
      `Colpevole principale non valido nella configurazione del caso: "${String(truth.colpevole_principale)}".`
    );
  }
  for (const accomplice of truth.complici_chiave) {
    if (!isSuspectId(accomplice)) {
      throw new Error(
        `Complice non valido nella configurazione del caso: "${String(accomplice)}".`
      );
    }
    if (accomplice === truth.colpevole_principale) {
      throw new Error(
        `Il colpevole principale "${truth.colpevole_principale}" non può comparire anche tra i complici chiave.`
      );
    }
  }
  if (truth.min_indizi_per_accusa < 1) {
    throw new Error(
      'min_indizi_per_accusa deve essere almeno 1 nella configurazione del caso.'
    );
  }
}

/**
 * Motore di risoluzione dell'Accusa Finale di "Ombra sul Molo".
 */
export class CaseResolver {
  private readonly inventory: InventoryManager;
  private readonly notebook: NotebookManager;
  private readonly truth: CaseTruthConfig;

  constructor(
    inventory: InventoryManager,
    notebook: NotebookManager,
    truth: CaseTruthConfig = DEFAULT_CASE_TRUTH
  ) {
    validateCaseTruth(truth);
    this.inventory = inventory;
    this.notebook = notebook;
    this.truth = truth;
  }

  /**
   * Controllo anti-spoiler consultabile durante l'indagine dalla futura UI:
   * verifica esclusivamente quanti indizi generici ha raccolto/esaminato Krow,
   * senza mai rivelare la verità del caso né quali siano prove vere o depistaggi.
   */
  public canAttemptAccusation(): AccusationReadiness {
    const clueViews = this.inventory.getNotebookClueViews();
    const indiziRaccolti = clueViews.length;
    const indiziEsaminati = clueViews.filter((view) => view.esaminato).length;

    return {
      ready: indiziRaccolti >= this.truth.min_indizi_per_accusa,
      indizi_raccolti: indiziRaccolti,
      indizi_esaminati: indiziEsaminati,
      minimo_richiesto: this.truth.min_indizi_per_accusa,
    };
  }

  /**
   * Valuta l'Accusa Finale presentata da Krow in modo puro e deterministico.
   * Restituisce un errore tipizzato se il payload contiene oggetti non raccolti,
   * utilità, sospettati non validi o collegamenti inesistenti.
   */
  public resolveAccusation(payload: AccusationPayload): CaseResolutionResult {
    // ------------------------------------------------------------------------
    // 1. Pre-validazione anti-imbroglio del payload
    // ------------------------------------------------------------------------
    if (!isSuspectId(payload.accusato_principale)) {
      return {
        ok: false,
        reason: 'INVALID_SUSPECT',
        message: `Sospettato principale non valido: "${String(payload.accusato_principale)}".`,
      };
    }

    const compliciAccusati: SuspectId[] = [];
    const seenAccomplices = new Set<SuspectId>();
    if (payload.complici_accusati) {
      for (const rawAccomplice of payload.complici_accusati) {
        if (!isSuspectId(rawAccomplice)) {
          return {
            ok: false,
            reason: 'INVALID_SUSPECT',
            message: `Complice accusato non valido: "${String(rawAccomplice)}".`,
          };
        }
        if (rawAccomplice === payload.accusato_principale) {
          return {
            ok: false,
            reason: 'ACCOMPLICE_SAME_AS_PRINCIPAL',
            message: `"${SUSPECT_LABELS[rawAccomplice]}" non può essere indicato sia come colpevole principale sia come complice.`,
          };
        }
        if (!seenAccomplices.has(rawAccomplice)) {
          seenAccomplices.add(rawAccomplice);
          compliciAccusati.push(rawAccomplice);
        }
      }
    }

    const evidenceIds = deduplicateStrings(payload.indizi_a_carico);
    if (evidenceIds.length === 0) {
      return {
        ok: false,
        reason: 'NO_EVIDENCE_PROVIDED',
        message:
          'Impossibile formulare un’accusa senza allegare almeno un indizio raccolto.',
      };
    }

    const admittedClues: ClueInventoryItem[] = [];
    for (const itemId of evidenceIds) {
      const item = this.inventory.getItem(itemId);
      if (!item) {
        return {
          ok: false,
          reason: 'ITEM_NOT_FOUND',
          message: `Oggetto "${itemId}" non trovato nel catalogo.`,
        };
      }
      if (item.stato === 'nascosto') {
        return {
          ok: false,
          reason: 'ITEM_NOT_COLLECTED',
          message: `Impossibile usare "${item.nome}" nell’accusa: Krow non lo ha ancora raccolto.`,
        };
      }
      if (!isClueItem(item)) {
        return {
          ok: false,
          reason: 'UTILITY_NOT_ADMISSIBLE',
          message: `"${item.nome}" è uno strumento di utilità e non può essere presentato come prova d’accusa.`,
        };
      }
      admittedClues.push(item);
    }

    const usedEvidenceSet = new Set<string>(evidenceIds);
    const allNotebookLinks = this.notebook.getAllLinks();
    const linksById = new Map<string, DeductionLink>();
    for (const link of allNotebookLinks) {
      linksById.set(link.id, link);
    }

    const selectedLinks: DeductionLink[] = [];
    if (payload.collegamenti_usati !== undefined) {
      const requestedLinkIds = deduplicateStrings(payload.collegamenti_usati);
      for (const linkId of requestedLinkIds) {
        const link = linksById.get(linkId);
        if (!link) {
          return {
            ok: false,
            reason: 'LINK_NOT_FOUND',
            message: `Collegamento deduttivo "${linkId}" non trovato nel Taccuino di Krow.`,
          };
        }
        selectedLinks.push(link);
      }
    } else {
      // Selezione automatica: tutti i DeductionLink tra due indizi inclusi nell'accusa.
      for (const link of allNotebookLinks) {
        if (
          usedEvidenceSet.has(link.fromItemId) &&
          usedEvidenceSet.has(link.toItemId)
        ) {
          selectedLinks.push(link);
        }
      }
    }

    // ------------------------------------------------------------------------
    // 2. Valutazione sui 4 pilastri
    // ------------------------------------------------------------------------
    const { pesi, soglie } = this.truth;
    const coreSuspects = new Set<SuspectId>([
      this.truth.colpevole_principale,
      ...this.truth.complici_chiave,
    ]);
    const realAccomplicesSet = new Set<SuspectId>(this.truth.complici_chiave);

    // --- Pilastro A: Prove (`prova_vera` vs `depistaggio` + complici) ---
    const proveValideUsate: string[] = [];
    const proveEsaminateUsate: string[] = [];
    const depistaggiUsati: string[] = [];
    let provePositive = 0;
    let provePenalty = 0;

    for (const clue of admittedClues) {
      if (clue.categoria === 'prova_vera') {
        proveValideUsate.push(clue.id);
        if (clue.esaminato) {
          proveEsaminateUsate.push(clue.id);
        }

        const pertinent = coreSuspects.has(clue.sospettato_collegato);
        if (pertinent) {
          provePositive += clue.esaminato
            ? pesi.prova_pertinente_esaminata
            : pesi.prova_pertinente_non_esaminata;
        } else {
          provePositive += clue.esaminato
            ? pesi.prova_secondaria_esaminata
            : pesi.prova_secondaria_non_esaminata;
        }
      } else {
        depistaggiUsati.push(clue.id);
        provePenalty += pesi.penalita_depistaggio;
      }
    }

    const compliciSmascherati: SuspectId[] = [];
    const compliciErrati: SuspectId[] = [];
    for (const accused of compliciAccusati) {
      if (realAccomplicesSet.has(accused)) {
        compliciSmascherati.push(accused);
        provePositive += pesi.bonus_complice_corretto;
      } else {
        compliciErrati.push(accused);
        provePenalty += pesi.penalita_complice_errato;
      }
    }

    const accusedAccomplicesSet = new Set<SuspectId>(compliciAccusati);
    const compliciSfuggiti: SuspectId[] = this.truth.complici_chiave.filter(
      (id) => !accusedAccomplicesSet.has(id)
    );

    const punteggioProve =
      Math.min(provePositive, pesi.max_pilastro_prove) - provePenalty;

    // --- Pilastro B: Interrogatori (contraddittorio mirato sulle prove vere) ---
    const proveConInterrogatorio: string[] = [];
    for (const clue of admittedClues) {
      if (
        clue.categoria === 'prova_vera' &&
        this.inventory.hasBeenPresentedTo(clue.id, clue.sospettato_collegato)
      ) {
        proveConInterrogatorio.push(clue.id);
      }
    }

    const punteggioInterrogatori = Math.min(
      proveConInterrogatorio.length * pesi.bonus_interrogatorio_mirato,
      pesi.max_pilastro_interrogatori
    );

    // --- Pilastro C: Deduzioni (`DeductionLink`) ---
    const deduzioniValide: string[] = [];
    const deduzioniFallaci: string[] = [];
    let deduzioniPositive = 0;
    let deduzioniPenalty = 0;

    for (const link of selectedLinks) {
      const fromItem = this.inventory.getItem(link.fromItemId);
      const toItem = this.inventory.getItem(link.toItemId);

      if (
        fromItem &&
        toItem &&
        fromItem.categoria === 'prova_vera' &&
        toItem.categoria === 'prova_vera'
      ) {
        deduzioniValide.push(link.id);
        deduzioniPositive += pesi.bonus_deduzione_valida;
      } else {
        deduzioniFallaci.push(link.id);
        deduzioniPenalty += pesi.penalita_deduzione_fallace;
      }
    }

    const punteggioDeduzioni =
      Math.min(deduzioniPositive, pesi.max_pilastro_deduzioni) -
      deduzioniPenalty;

    // --- Pilastro D: Rigore investigativo (`valutazione_krow`) ---
    const depistaggiSmentiti: string[] = [];
    let rigoreRaw = 0;

    for (const proofId of proveValideUsate) {
      if (this.notebook.getEntry(proofId)?.valutazione_krow === 'pista_valida') {
        rigoreRaw += pesi.bonus_valutazione_pista_valida;
      }
    }

    for (const entry of this.notebook.getAllEntries()) {
      const invItem = this.inventory.getItem(entry.itemId);
      if (
        invItem &&
        invItem.categoria === 'depistaggio' &&
        entry.valutazione_krow === 'smentito' &&
        !usedEvidenceSet.has(entry.itemId)
      ) {
        depistaggiSmentiti.push(entry.itemId);
        rigoreRaw += pesi.bonus_depistaggio_smentito;
      }
    }

    const punteggioRigore = Math.min(rigoreRaw, pesi.max_pilastro_rigore);

    const punteggioGrezzo =
      punteggioProve +
      punteggioInterrogatori +
      punteggioDeduzioni +
      punteggioRigore;
    const punteggioTotale = clamp(punteggioGrezzo, 0, 100);

    const breakdown: ScoreBreakdown = {
      prove: punteggioProve,
      interrogatori: punteggioInterrogatori,
      deduzioni: punteggioDeduzioni,
      rigore_investigativo: punteggioRigore,
      punteggio_grezzo: punteggioGrezzo,
      punteggio_totale: punteggioTotale,
    };

    // ------------------------------------------------------------------------
    // 3. Copertura prove chiave e calcolo del verdetto (`EndingTier`)
    // ------------------------------------------------------------------------
    const examinedSet = new Set<string>(proveEsaminateUsate);
    const proveChiaveCoperte: string[] = [];
    const proveChiaveMancanti: string[] = [];
    let allKeyProofsExamined = true;

    for (const keyId of this.truth.prove_chiave_richieste) {
      if (usedEvidenceSet.has(keyId)) {
        proveChiaveCoperte.push(keyId);
        if (!examinedSet.has(keyId)) {
          allKeyProofsExamined = false;
        }
      } else {
        proveChiaveMancanti.push(keyId);
      }
    }

    const colpevoleCorretto =
      payload.accusato_principale === this.truth.colpevole_principale;

    const verdetto: EndingTier = this.determineVerdict({
      colpevoleCorretto,
      punteggioTotale,
      depistaggiCount: depistaggiUsati.length,
      missingKeyProofsCount: proveChiaveMancanti.length,
      allKeyProofsExamined,
      soglie,
    });

    const osservazioni = this.buildObservations({
      verdetto,
      colpevoleCorretto,
      accusatoPrincipale: payload.accusato_principale,
      proveChiaveMancanti,
      allKeyProofsExamined,
      depistaggiUsati,
      depistaggiSmentiti,
      proveConInterrogatorio,
      deduzioniValide,
      deduzioniFallaci,
      compliciSmascherati,
      compliciSfuggiti,
      compliciErrati,
    });

    const report: AccusationReport = {
      verdetto,
      colpevole_corretto: colpevoleCorretto,
      accusato_principale: payload.accusato_principale,
      vero_colpevole: this.truth.colpevole_principale,
      punteggio_totale: punteggioTotale,
      breakdown,
      prove_valide_usate: proveValideUsate,
      prove_esaminate_usate: proveEsaminateUsate,
      prove_chiave_coperte: proveChiaveCoperte,
      prove_chiave_mancanti: proveChiaveMancanti,
      depistaggi_usati: depistaggiUsati,
      depistaggi_smentiti: depistaggiSmentiti,
      prove_con_interrogatorio: proveConInterrogatorio,
      deduzioni_valide: deduzioniValide,
      deduzioni_fallaci: deduzioniFallaci,
      complici_smascherati: compliciSmascherati,
      complici_sfuggiti: compliciSfuggiti,
      complici_errati: compliciErrati,
      osservazioni,
    };

    return { ok: true, report };
  }

  // ==========================================================================
  // Helper privati di classificazione verdetto e sintesi narrativa
  // ==========================================================================

  private determineVerdict(params: {
    readonly colpevoleCorretto: boolean;
    readonly punteggioTotale: number;
    readonly depistaggiCount: number;
    readonly missingKeyProofsCount: number;
    readonly allKeyProofsExamined: boolean;
    readonly soglie: CaseTruthConfig['soglie'];
  }): EndingTier {
    if (!params.colpevoleCorretto) {
      return 'errore_giudiziario';
    }

    if (
      params.punteggioTotale >= params.soglie.min_punteggio_perfetto &&
      params.depistaggiCount === 0 &&
      params.missingKeyProofsCount === 0 &&
      params.allKeyProofsExamined
    ) {
      return 'caso_chiuso_perfetto';
    }

    if (params.punteggioTotale >= params.soglie.min_punteggio_fragile) {
      return 'colpevole_ma_fragile';
    }

    return 'accusa_respinta';
  }

  private buildObservations(ctx: {
    readonly verdetto: EndingTier;
    readonly colpevoleCorretto: boolean;
    readonly accusatoPrincipale: SuspectId;
    readonly proveChiaveMancanti: readonly string[];
    readonly allKeyProofsExamined: boolean;
    readonly depistaggiUsati: readonly string[];
    readonly depistaggiSmentiti: readonly string[];
    readonly proveConInterrogatorio: readonly string[];
    readonly deduzioniValide: readonly string[];
    readonly deduzioniFallaci: readonly string[];
    readonly compliciSmascherati: readonly SuspectId[];
    readonly compliciSfuggiti: readonly SuspectId[];
    readonly compliciErrati: readonly SuspectId[];
  }): string[] {
    const notes: string[] = [];
    const accusedLabel = SUSPECT_LABELS[ctx.accusatoPrincipale];
    const culpritLabel = SUSPECT_LABELS[this.truth.colpevole_principale];

    if (ctx.colpevoleCorretto) {
      notes.push(
        `Hai identificato correttamente il colpevole principale: ${culpritLabel}.`
      );
    } else {
      notes.push(
        `Hai accusato ${accusedLabel}, ma la vera mente dietro l’ombra sul molo era ${culpritLabel}.`
      );
    }

    if (ctx.proveChiaveMancanti.length > 0) {
      notes.push(
        `Mancano ${ctx.proveChiaveMancanti.length} prove chiave decisive per blindare il fascicolo davanti all’Ispettore Grugno.`
      );
    } else if (!ctx.allKeyProofsExamined) {
      notes.push(
        'Hai portato tutte le prove chiave, ma almeno una non è stata esaminata a fondo prima dell’accusa.'
      );
    }

    if (ctx.depistaggiUsati.length > 0) {
      notes.push(
        `Hai incluso ${ctx.depistaggiUsati.length} depistaggi tra le prove a carico, indebolendo la credibilità dell’accusa.`
      );
    }

    if (ctx.depistaggiSmentiti.length > 0) {
      notes.push(
        `Rigore investigativo: hai correttamente smentito e lasciato fuori dall’accusa ${ctx.depistaggiSmentiti.length} depistaggi.`
      );
    }

    if (ctx.proveConInterrogatorio.length > 0) {
      notes.push(
        `Contraddittorio efficace: ${ctx.proveConInterrogatorio.length} prove d’accusa erano già state contestate direttamente ai sospettati.`
      );
    }

    if (ctx.deduzioniValide.length > 0) {
      notes.push(
        `Bacheca deduttiva: ${ctx.deduzioniValide.length} collegamenti solidi rafforzano la ricostruzione dei fatti.`
      );
    }

    if (ctx.deduzioniFallaci.length > 0) {
      notes.push(
        `${ctx.deduzioniFallaci.length} collegamenti deduttivi poggiano su depistaggi e non reggono all’esame finale.`
      );
    }

    if (ctx.compliciSmascherati.length > 0) {
      const names = ctx.compliciSmascherati
        .map((id) => SUSPECT_LABELS[id])
        .join(', ');
      notes.push(`Complici smascherati: ${names}.`);
    }

    if (ctx.compliciErrati.length > 0) {
      const names = ctx.compliciErrati
        .map((id) => SUSPECT_LABELS[id])
        .join(', ');
      notes.push(`Accuse infondate di complicità verso: ${names}.`);
    }

    if (
      ctx.verdetto === 'colpevole_ma_fragile' &&
      ctx.compliciSfuggiti.length > 0
    ) {
      notes.push(
        `La pista regge a fatica: ${ctx.compliciSfuggiti.length} complici rischiano di farla franca nella nebbia.`
      );
    }

    return notes;
  }
}
