/**
 * Surge Protocol - Faction standing
 *
 * One table drives the tiers, what each tier is worth, and the SQL that keeps
 * character_reputations.current_tier in step with current_value.
 */

import type { ReputationTier } from '../db/types';

export const MIN_REPUTATION = -100;
export const MAX_REPUTATION = 100;

/** Standing needed to join a faction, or to fight for it without joining. */
export const JOIN_REPUTATION = 20;
export const LEAVE_PENALTY = 10;

interface Tier {
  tier: ReputationTier;
  /** Lowest reputation in this tier */
  from: number;
  /** Extra pay on the faction's jobs, and the discount in their shops */
  payBonus: number;
  rank: string;
  perk?: string;
}

/** Best tier first. */
const TIERS: Tier[] = [
  { tier: 'REVERED', from: 90, payBonus: 0.2, rank: 'CAPTAIN', perk: '20% extra pay on their jobs, and 20% off in their shops' },
  { tier: 'ALLIED', from: 60, payBonus: 0.1, rank: 'OPERATIVE', perk: '10% extra pay on their jobs, and 10% off in their shops' },
  {
    tier: 'FRIENDLY',
    from: JOIN_REPUTATION,
    payBonus: 0.05,
    rank: 'INITIATE',
    perk: 'Trusted jobs, 5% extra pay, 5% off in their shops, and a place on their side in a war',
  },
  { tier: 'NEUTRAL', from: -19, payBonus: 0, rank: 'INITIATE' },
  { tier: 'UNFRIENDLY', from: -59, payBonus: 0, rank: 'INITIATE' },
  { tier: 'HOSTILE', from: MIN_REPUTATION, payBonus: 0, rank: 'INITIATE' },
];

function find(value: number): Tier {
  return TIERS.find((t) => value >= t.from) ?? TIERS[TIERS.length - 1]!;
}

export const getReputationTier = (value: number): ReputationTier => find(value).tier;
export const getPayBonus = (value: number): number => find(value).payBonus;
export const getMemberRank = (value: number): string => find(value).rank;

/** The same tiers as getReputationTier, as a SQL expression. */
export function tierSql(value: string): string {
  const cases = TIERS.slice(0, -1).map((t) => `WHEN ${value} >= ${t.from} THEN '${t.tier}'`);
  return `CASE ${cases.join(' ')} ELSE '${TIERS[TIERS.length - 1]!.tier}' END`;
}

/** The next tier up, or null at the top. */
export function getNextTier(value: number): { tier: ReputationTier; requiredReputation: number } | null {
  const next = TIERS[TIERS.indexOf(find(value)) - 1];
  return next ? { tier: next.tier, requiredReputation: next.from } : null;
}

/** What standing with a faction buys, cheapest first. */
export function getPerks(value: number) {
  return TIERS.filter((t) => t.perk)
    .reverse()
    .map((t) => ({
      tier: t.tier,
      requiredReputation: t.from,
      description: t.perk!,
      isUnlocked: value >= t.from,
    }));
}

/** Parse a JSON column that holds {faction id: number}. */
export function parseReputationMap(json: string | null | undefined): Record<string, number> {
  return json ? (JSON.parse(json) as Record<string, number>) : {};
}
