/**
 * ============================================================================
 * OMBRA SUL MOLO — Verità canonica del caso di default (`DEFAULT_CASE_TRUTH`)
 * ============================================================================
 * Configurazione isolata e facilmente sostituibile:
 * - Colpevole principale: Viviana ("La Vipera"), mente del contrabbando.
 * - Complici chiave: Comandante Vane, Tazio ("Il Castoro"), Arsenio ("Lo Sciacallo").
 * - Prove chiave richieste: le 4 `prova_vera` che incastrano l'intera filiera
 *   dal registro portuale alle casse dal doppio fondo fino al deposito nel cimitero.
 */

import type { ItemId } from '../inventory/catalog';
import type {
  CaseTruthConfig,
  ScoringWeights,
  VerdictThresholds,
} from './types';

/** Pesi bilanciati su 4 pilastri (55 + 20 + 15 + 10 = 100 punti massimi). */
export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  prova_pertinente_esaminata: 12,
  prova_pertinente_non_esaminata: 6,
  prova_secondaria_esaminata: 4,
  prova_secondaria_non_esaminata: 2,
  max_pilastro_prove: 55,
  penalita_depistaggio: 15,
  bonus_complice_corretto: 3,
  penalita_complice_errato: 5,
  bonus_interrogatorio_mirato: 5,
  max_pilastro_interrogatori: 20,
  bonus_deduzione_valida: 5,
  penalita_deduzione_fallace: 3,
  max_pilastro_deduzioni: 15,
  bonus_valutazione_pista_valida: 2,
  bonus_depistaggio_smentito: 2,
  max_pilastro_rigore: 10,
};

/** Soglie di verdetto per i finali graduati. */
export const DEFAULT_VERDICT_THRESHOLDS: VerdictThresholds = {
  min_punteggio_perfetto: 75,
  min_punteggio_fragile: 40,
};

/** Prove chiave canoniche tipizzate sugli ID del catalogo. */
export const DEFAULT_KEY_PROOFS: readonly ItemId[] = [
  'pv_02_fiala_veleno',
  'pv_01_registro_strappato',
  'pv_03_tavola_doppio_fondo',
  'pv_04_pala_terriccio',
] as const;

/** Configurazione di default per il caso principale di "Ombra sul Molo". */
export const DEFAULT_CASE_TRUTH: CaseTruthConfig = {
  colpevole_principale: 'viviana',
  complici_chiave: ['vane', 'tazio', 'arsenio'],
  prove_chiave_richieste: DEFAULT_KEY_PROOFS,
  min_indizi_per_accusa: 1,
  pesi: DEFAULT_SCORING_WEIGHTS,
  soglie: DEFAULT_VERDICT_THRESHOLDS,
};
