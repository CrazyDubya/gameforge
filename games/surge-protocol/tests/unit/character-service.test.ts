/**
 * Surge Protocol - Character Services Unit Tests
 *
 * Tests for:
 * - StatelessHumanityCalculator
 */

import { describe, test, expect } from 'vitest';
import {
  StatelessHumanityCalculator,
  HUMANITY_THRESHOLDS,
} from '../../src/services/character/humanity';

// =============================================================================
// HUMANITY CALCULATOR TESTS
// =============================================================================

describe('StatelessHumanityCalculator', () => {
  const calc = new StatelessHumanityCalculator();

  describe('getThreshold', () => {
    test('returns Fully Human for 100', () => {
      expect(calc.getThreshold(100).name).toBe('Fully Human');
    });

    test('returns Augmented for 80-99', () => {
      expect(calc.getThreshold(80).name).toBe('Augmented');
      expect(calc.getThreshold(99).name).toBe('Augmented');
    });

    test('returns Chromed for 60-79', () => {
      expect(calc.getThreshold(60).name).toBe('Chromed');
      expect(calc.getThreshold(79).name).toBe('Chromed');
    });

    test('returns Hollowed for 40-59', () => {
      expect(calc.getThreshold(40).name).toBe('Hollowed');
      expect(calc.getThreshold(59).name).toBe('Hollowed');
    });

    test('returns Borged for 20-39', () => {
      expect(calc.getThreshold(20).name).toBe('Borged');
      expect(calc.getThreshold(39).name).toBe('Borged');
    });

    test('returns Lost for 0-19', () => {
      expect(calc.getThreshold(0).name).toBe('Lost');
      expect(calc.getThreshold(19).name).toBe('Lost');
    });
  });

  describe('getAllThresholds', () => {
    test('returns 6 thresholds', () => {
      expect(calc.getAllThresholds().length).toBe(6);
    });

    test('thresholds are in descending order', () => {
      const thresholds = calc.getAllThresholds();
      for (let i = 0; i < thresholds.length - 1; i++) {
        expect(thresholds[i].level).toBeGreaterThan(thresholds[i + 1].level);
      }
    });
  });

  describe('getCyberpsychosisRisk', () => {
    test('returns NONE for high humanity', () => {
      expect(calc.getCyberpsychosisRisk(100)).toBe('NONE');
      expect(calc.getCyberpsychosisRisk(80)).toBe('NONE');
      expect(calc.getCyberpsychosisRisk(61)).toBe('NONE');
    });

    test('returns LOW for 41-60', () => {
      expect(calc.getCyberpsychosisRisk(60)).toBe('LOW');
      expect(calc.getCyberpsychosisRisk(41)).toBe('LOW');
    });

    test('returns MODERATE for 21-40', () => {
      expect(calc.getCyberpsychosisRisk(40)).toBe('MODERATE');
      expect(calc.getCyberpsychosisRisk(21)).toBe('MODERATE');
    });

    test('returns HIGH for 11-20', () => {
      expect(calc.getCyberpsychosisRisk(20)).toBe('HIGH');
      expect(calc.getCyberpsychosisRisk(11)).toBe('HIGH');
    });

    test('returns CRITICAL for 0-10', () => {
      expect(calc.getCyberpsychosisRisk(10)).toBe('CRITICAL');
      expect(calc.getCyberpsychosisRisk(0)).toBe('CRITICAL');
    });
  });

  describe('isShadowActive', () => {
    test('returns false for humanity above 60', () => {
      expect(calc.isShadowActive(100)).toBe(false);
      expect(calc.isShadowActive(61)).toBe(false);
    });

    test('returns true for humanity at or below 60', () => {
      expect(calc.isShadowActive(60)).toBe(true);
      expect(calc.isShadowActive(30)).toBe(true);
      expect(calc.isShadowActive(0)).toBe(true);
    });
  });

  describe('hasForkRisk', () => {
    test('returns false for humanity above 20', () => {
      expect(calc.hasForkRisk(100)).toBe(false);
      expect(calc.hasForkRisk(50)).toBe(false);
      expect(calc.hasForkRisk(21)).toBe(false);
    });

    test('returns true for humanity at or below 20', () => {
      expect(calc.hasForkRisk(20)).toBe(true);
      expect(calc.hasForkRisk(10)).toBe(true);
      expect(calc.hasForkRisk(0)).toBe(true);
    });
  });

  describe('getAlgorithmMessage', () => {
    test('returns appropriate message for each threshold', () => {
      expect(calc.getAlgorithmMessage(100)).toContain('BASELINE HUMAN');
      expect(calc.getAlgorithmMessage(80)).toContain('ACCEPTABLE');
      expect(calc.getAlgorithmMessage(60)).toContain('SHADOW PROTOCOLS');
      expect(calc.getAlgorithmMessage(40)).toContain('CRITICAL');
      expect(calc.getAlgorithmMessage(20)).toContain('FORK PROBABILITY');
      expect(calc.getAlgorithmMessage(0)).toContain('FORMER HUMAN');
    });
  });

  describe('estimateHumanityAfterAugment', () => {
    test('subtracts base cost with no existing augments', () => {
      expect(calc.estimateHumanityAfterAugment(100, 10, 0)).toBe(90);
    });

    test('applies modifier for existing augments', () => {
      // With 2 existing augments: modifier = 1 + (2 * 0.05) = 1.1
      // Cost = 10 * 1.1 = 11
      expect(calc.estimateHumanityAfterAugment(100, 10, 2)).toBe(89);
    });

    test('does not go below 0', () => {
      expect(calc.estimateHumanityAfterAugment(5, 20, 0)).toBe(0);
    });

    test('higher augment count increases cost', () => {
      const cost0 = 100 - calc.estimateHumanityAfterAugment(100, 10, 0);
      const cost5 = 100 - calc.estimateHumanityAfterAugment(100, 10, 5);
      const cost10 = 100 - calc.estimateHumanityAfterAugment(100, 10, 10);

      expect(cost5).toBeGreaterThan(cost0);
      expect(cost10).toBeGreaterThan(cost5);
    });
  });
});

// =============================================================================
// HUMANITY THRESHOLDS TESTS
// =============================================================================

describe('HUMANITY_THRESHOLDS', () => {
  test('has 6 thresholds', () => {
    expect(HUMANITY_THRESHOLDS.length).toBe(6);
  });

  test('threshold levels decrease from 100 to 0', () => {
    expect(HUMANITY_THRESHOLDS[0].level).toBe(100);
    expect(HUMANITY_THRESHOLDS[HUMANITY_THRESHOLDS.length - 1].level).toBe(0);
  });

  test('each threshold has Algorithm message', () => {
    for (const threshold of HUMANITY_THRESHOLDS) {
      expect(threshold.algorithm_message).toBeTruthy();
      expect(threshold.algorithm_message.length).toBeGreaterThan(10);
    }
  });

  test('low humanity thresholds have more effects', () => {
    const fullyHuman = HUMANITY_THRESHOLDS.find((t) => t.level === 100);
    const borged = HUMANITY_THRESHOLDS.find((t) => t.level === 20);

    expect(fullyHuman?.effects.length).toBeLessThan(borged?.effects.length || 0);
  });

  test('Borged threshold has fork risk unlock', () => {
    const borged = HUMANITY_THRESHOLDS.find((t) => t.level === 20);
    const forkUnlock = borged?.effects.find(
      (e) => e.type === 'UNLOCK' && e.target === 'fork_creation'
    );
    expect(forkUnlock).toBeTruthy();
  });

  test('Chromed threshold activates shadow dialogue', () => {
    const chromed = HUMANITY_THRESHOLDS.find((t) => t.level === 60);
    const shadowUnlock = chromed?.effects.find(
      (e) => e.type === 'UNLOCK' && e.target === 'shadow_dialogue'
    );
    expect(shadowUnlock).toBeTruthy();
  });
});
