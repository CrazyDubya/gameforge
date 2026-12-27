/**
 * Surge Protocol - Character Services
 *
 * Services for character management including:
 * - Humanity (thresholds, cyberpsychosis, shadow)
 */

export {
  HumanityService,
  StatelessHumanityCalculator,
  HUMANITY_THRESHOLDS,
  type HumanityThreshold,
  type ThresholdEffect,
  type HumanitySnapshot,
  type HumanityChangeResult,
  type HumanityChangeSource,
  type AugmentHumanityCost,
} from './humanity';
