/**
 * The 2d6 skill check: roll plus bonus must reach the difficulty. A 12 always
 * passes. `totalBonus` comes from getSkillCheckData and includes the attribute.
 */

import { calculateSuccessProbability } from './dice';

/** Chance to pass, in percent. */
export function skillCheckOdds(totalBonus: number, difficulty: number): number {
  // 10 is the attribute value with no modifier; 3% is the chance of a 12
  return Math.max(3, Math.round(calculateSuccessProbability(10, 0, totalBonus, difficulty)));
}

export function rollSkillCheck(totalBonus: number, difficulty: number) {
  const die = () => Math.floor(Math.random() * 6) + 1;
  const roll = die() + die();
  const total = roll + totalBonus;
  return { roll, total, success: roll === 12 || total >= difficulty };
}
