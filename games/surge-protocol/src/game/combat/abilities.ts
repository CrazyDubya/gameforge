/** One ability per track, usable once per fight. It does not take the turn's action. */

export type AbilityCode = 'BURST' | 'BRACE' | 'GLITCH' | 'BLUFF' | 'OVERCLOCK';

export interface Ability {
  code: AbilityCode;
  name: string;
  description: string;
}

export const OVERCLOCK_DAMAGE = 8;

/** By track id. The rules are in useAbility in engine.ts. */
export const TRACK_ABILITIES: Record<string, Ability> = {
  'track-vector': { code: 'BURST', name: 'Burst', description: 'After you move, move again.' },
  'track-sentinel': { code: 'BRACE', name: 'Brace', description: 'Guard this turn and still act.' },
  'track-netweaver': { code: 'GLITCH', name: 'Glitch', description: 'The nearest enemy loses its next turn.' },
  'track-interface': { code: 'BLUFF', name: 'Talk down', description: 'One enemy at a third of its health or less gives up.' },
  'track-machinist': {
    code: 'OVERCLOCK', name: 'Overclock', description: `Your next hit does ${OVERCLOCK_DAMAGE} more damage.`,
  },
};
