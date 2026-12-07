/**
 * ============================================================================
 * OMBRA SUL MOLO — Entry point pubblico del modulo CaseResolver
 * ============================================================================
 */

export { CaseResolver } from './caseResolver';

export {
  DEFAULT_CASE_TRUTH,
  DEFAULT_KEY_PROOFS,
  DEFAULT_SCORING_WEIGHTS,
  DEFAULT_VERDICT_THRESHOLDS,
} from './defaultCaseTruth';

export type {
  AccusationErrorCode,
  AccusationPayload,
  AccusationReadiness,
  AccusationReport,
  CaseResolutionResult,
  CaseTruthConfig,
  EndingTier,
  ScoreBreakdown,
  ScoringWeights,
  VerdictThresholds,
} from './types';
