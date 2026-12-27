/**
 * Surge Protocol - Shop rules
 *
 * Prices, daily stock and haggling. Everything here is pure; src/api/economy/market.ts
 * loads the data and saves the trades.
 *
 * No route through the shops may turn a profit: tests/integration/market.test.ts
 * checks the cheapest possible price of every item against the best offer for it.
 */

import { getPayBonus, getReputationTier } from '../factions';

/** Items of a shop's rotating stock on offer each day */
const ROTATING_PER_DAY = 2;
/** What the other side of the counter thinks of you, when it is not much */
const UNFRIENDLY_SURCHARGE = 0.1;

/** Shops run on UTC days, so everyone sees the same stock. */
export const shopDay = (now = new Date()): string => now.toISOString().slice(0, 10);

export function nextShopDay(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();
}

/** Price change from standing with the shop's owner; -0.1 is 10% off. */
export function standingChange(standing: number): number {
  if (getReputationTier(standing) === 'UNFRIENDLY') return UNFRIENDLY_SURCHARGE;
  return -getPayBonus(standing);
}

/** What one item costs. Negative changes are discounts. */
export const buyPrice = (basePrice: number, shopModifier: number, standing: number, haggle: number): number =>
  Math.max(1, Math.ceil(basePrice * shopModifier * (1 + standing) * (1 + haggle) - 1e-6));

/** What the shop pays for one item. A good haggle works for both. */
export const sellPrice = (basePrice: number, shopModifier: number, haggle: number): number =>
  Math.floor(basePrice * shopModifier * (1 - haggle) + 1e-6);

/** The part of the rotating stock that is on offer on this day. */
export function rotatingStock(pool: string[], shopId: string, day: string): string[] {
  const hash = (text: string) => {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    // Mix, so that days next to each other differ
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    return (h ^ (h >>> 13)) >>> 0;
  };
  return pool
    .map((item) => ({ item, rank: hash(`${shopId}|${day}|${item}`) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, ROTATING_PER_DAY)
    .map(({ item }) => item);
}

/** The price change a haggle earns, until the end of the day. */
export function haggleChange(check: { roll: number; total: number; success: boolean }, difficulty: number): number {
  if (check.roll === 2) return 0.05;
  if (!check.success) return 0;
  return check.roll === 12 || check.total >= difficulty + 4 ? -0.15 : -0.1;
}
