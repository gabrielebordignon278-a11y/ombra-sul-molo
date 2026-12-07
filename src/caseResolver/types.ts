/**
 * ============================================================================
 * OMBRA SUL MOLO — Tipi e contratti del modulo CaseResolver (Accusa Finale)
 * ============================================================================
 * Modella la verità del caso (isolata dal Taccuino durante l'indagine),
 * il payload dell'accusa presentata da Krow all'Ispettore Grugno, il calcolo
 * trasparente sui 4 pilastri e il report finale graduato per i finali multipli.
 */

import type { SuspectId } from '../domain/characters';

// ----------------------------------------------------------------------------
// Configurazione della verità del caso (lato game design / sistema)
// ----------------------------------------------------------------------------

/** Pesi numerici dei 4 pilastri di valutazione (totale teorico 0..100). */
export interface ScoringWeights {
  /** Punti per una `prova_vera` pertinente (colpevole/complici) ed esaminata. */
  readonly prova_pertinente_esaminata: number;
  /** Punti per una `prova_vera` pertinente ma non ancora esaminata. */
  readonly prova_pertinente_non_esaminata: number;
  /** Punti per una `prova_vera` non sul nucleo del complotto ma esaminata. */
  readonly prova_secondaria_esaminata: number;
  /** Punti per una `prova_vera` secondaria non esaminata. */
  readonly prova_secondaria_non_esaminata: number;
  /** Tetto massimo positivo del pilastro Prove. */
  readonly max_pilastro_prove: number;
  /** Penalità (valore positivo sottratto) per ogni `depistaggio` incluso nell'accusa. */
  readonly penalita_depistaggio: number;
  /** Bonus per ogni complice reale correttamente indicato in `complici_accusati`. */
  readonly bonus_complice_corretto: number;
  /** Penalità (valore positivo sottratto) per ogni innocente indicato tra `complici_accusati`. */
  readonly penalita_complice_errato: number;
  /** Bonus per ogni `prova_vera` d'accusa presentata in interrogatorio al sospettato collegato. */
  readonly bonus_interrogatorio_mirato: number;
  /** Tetto massimo del pilastro Interrogatori. */
  readonly max_pilastro_interrogatori: number;
  /** Bonus per ogni `DeductionLink` tra due `prova_vera` incluse nell'accusa. */
  readonly bonus_deduzione_valida: number;
  /** Penalità (valore positivo sottratto) per ogni `DeductionLink` appoggiato su un `depistaggio`. */
  readonly penalita_deduzione_fallace: number;
  /** Tetto massimo del pilastro Deduzioni. */
  readonly max_pilastro_deduzioni: number;
  /** Bonus per ogni `prova_vera` d'accusa marcata `'pista_valida'` nel Taccuino. */
  readonly bonus_valutazione_pista_valida: number;
  /** Bonus per ogni `depistaggio` nel Taccuino correttamente marcato `'smentito'`. */
  readonly bonus_depistaggio_smentito: number;
  /** Tetto massimo del pilastro Rigore Investigativo. */
  readonly max_pilastro_rigore: number;
}

/** Soglie per determinare il grado del finale quando il colpevole è corretto. */
export interface VerdictThresholds {
  /** Punteggio minimo (0..100) per `'caso_chiuso_perfetto'` (richiede anche 0 depistaggi e tutte le prove chiave). */
  readonly min_punteggio_perfetto: number;
  /** Punteggio minimo (0..100) per `'colpevole_ma_fragile'`; sotto questa soglia è `'accusa_respinta'`. */
  readonly min_punteggio_fragile: number;
}

/**
 * Configurazione completa della verità di un caso.
 * Totalmente isolata da `NotebookManager` e sostituibile per test o atti multipli.
 */
export interface CaseTruthConfig {
  readonly colpevole_principale: SuspectId;
  readonly complici_chiave: readonly SuspectId[];
  readonly prove_chiave_richieste: readonly string[];
  readonly min_indizi_per_accusa: number;
  readonly pesi: ScoringWeights;
  readonly soglie: VerdictThresholds;
}

// ----------------------------------------------------------------------------
// Controllo anti-spoiler pre-accusa e input dell'accusa
// ----------------------------------------------------------------------------

/** Stato di prontezza dell'indagine (100% anti-spoiler, consultabile dalla UI). */
export interface AccusationReadiness {
  readonly ready: boolean;
  readonly indizi_raccolti: number;
  readonly indizi_esaminati: number;
  readonly minimo_richiesto: number;
}

/** Accusa presentata da Krow all'Ispettore Grugno. */
export interface AccusationPayload {
  readonly accusato_principale: SuspectId;
  /** Complici opzionali indicati da Krow nell'accusa. */
  readonly complici_accusati?: readonly SuspectId[];
  /** Elenco di `itemId` selezionati dal Taccuino come prove a carico. */
  readonly indizi_a_carico: readonly string[];
  /**
   * Elenco opzionale di `linkId` dalla bacheca deduttiva di Krow.
   * Se omesso, `CaseResolver` considera automaticamente i `DeductionLink`
   * del Taccuino che collegano due indizi presenti in `indizi_a_carico`.
   */
  readonly collegamenti_usati?: readonly string[];
}

// ----------------------------------------------------------------------------
// Esiti, Breakdown e Report post-accusa
// ----------------------------------------------------------------------------

/** Esiti graduati dell'Accusa Finale. */
export type EndingTier =
  | 'caso_chiuso_perfetto'
  | 'colpevole_ma_fragile'
  | 'accusa_respinta'
  | 'errore_giudiziario';

/** Dettaglio numerico sui 4 pilastri della valutazione. */
export interface ScoreBreakdown {
  /** Pilastro A: qualità prove (`prova_vera` vs `depistaggio` + complici). */
  readonly prove: number;
  /** Pilastro B: contraddittorio in interrogatorio sulle prove d'accusa. */
  readonly interrogatori: number;
  /** Pilastro C: solidità dei collegamenti deduttivi tra prove. */
  readonly deduzioni: number;
  /** Pilastro D: coerenza delle valutazioni di Krow (`pista_valida`/`smentito`). */
  readonly rigore_investigativo: number;
  /** Somma grezza prima del clamping `[0, 100]`. */
  readonly punteggio_grezzo: number;
  /** Punteggio finale normalizzato in `[0, 100]`. */
  readonly punteggio_totale: number;
}

/** Report completo restituito SOLO al termine dell'Accusa Finale. */
export interface AccusationReport {
  readonly verdetto: EndingTier;
  readonly colpevole_corretto: boolean;
  readonly accusato_principale: SuspectId;
  readonly vero_colpevole: SuspectId;
  readonly punteggio_totale: number;
  readonly breakdown: ScoreBreakdown;
  /** Prove vere incluse nell'accusa. */
  readonly prove_valide_usate: readonly string[];
  /** Prove vere usate che erano state effettivamente esaminate da Krow. */
  readonly prove_esaminate_usate: readonly string[];
  /** Prove chiave richieste dal caso effettivamente coperte dall'accusa. */
  readonly prove_chiave_coperte: readonly string[];
  /** Prove chiave richieste che Krow non ha portato nell'accusa. */
  readonly prove_chiave_mancanti: readonly string[];
  /** Depistaggi erroneamente inclusi nell'accusa. */
  readonly depistaggi_usati: readonly string[];
  /** Depistaggi correttamente scartati/smentiti nel Taccuino (e non usati). */
  readonly depistaggi_smentiti: readonly string[];
  /** Prove vere presentate in interrogatorio al sospettato collegato. */
  readonly prove_con_interrogatorio: readonly string[];
  /** ID dei collegamenti deduttivi validi (tra due prove vere). */
  readonly deduzioni_valide: readonly string[];
  /** ID dei collegamenti deduttivi fallaci (poggiati su almeno un depistaggio). */
  readonly deduzioni_fallaci: readonly string[];
  /** Complici reali indicati correttamente da Krow. */
  readonly complici_smascherati: readonly SuspectId[];
  /** Complici reali non indicati da Krow. */
  readonly complici_sfuggiti: readonly SuspectId[];
  /** Personaggi innocenti accusati erroneamente come complici. */
  readonly complici_errati: readonly SuspectId[];
  /** Spiegazioni leggibili pronte per epilogo e schermata di riepilogo. */
  readonly osservazioni: readonly string[];
}

export type AccusationErrorCode =
  | 'INVALID_SUSPECT'
  | 'ACCOMPLICE_SAME_AS_PRINCIPAL'
  | 'NO_EVIDENCE_PROVIDED'
  | 'ITEM_NOT_FOUND'
  | 'ITEM_NOT_COLLECTED'
  | 'UTILITY_NOT_ADMISSIBLE'
  | 'LINK_NOT_FOUND';

export type CaseResolutionResult =
  | { readonly ok: true; readonly report: AccusationReport }
  | {
      readonly ok: false;
      readonly reason: AccusationErrorCode;
      readonly message: string;
    };
