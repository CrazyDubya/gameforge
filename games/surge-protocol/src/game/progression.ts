/**
 * Surge Protocol - Growth
 *
 * Experience raises the tier, and each tier gives skill and attribute points
 * (tier_definitions). Points left are never stored: they are what the tier gave
 * minus what was trained, so they cannot drift.
 */

/** Lifetime XP at which each tier starts. */
export const TIER_XP = [0, 100, 250, 500, 1000, 2000, 4000, 8000, 16000, 32000];

export const TRACK_TIER = 3;
export const SPECIALIZATION_TIER = 6;
export const HEALTH_PER_ENDURANCE = 10;

export const tierForXp = (lifetimeXp: number): number => TIER_XP.filter((xp) => lifetimeXp >= xp).length;

/** A skill cannot get ahead of the character's tier. */
export const skillCap = (tier: number, maxLevel: number): number => Math.min(tier, maxLevel);

/** What an attribute does in a fight besides helping its skills (Melee and Firearms cover attacks). Used by loadCourier in combat/fights.ts. */
export const ATTRIBUTE_USES: Record<string, string> = {
  AGI: 'Being harder to hit',
  VEL: 'Moving first',
  END: `Health (${HEALTH_PER_ENDURANCE} per point)`,
  RSN: 'Arguing your case with people',
  EMP: 'Reading what people do not say',
};
