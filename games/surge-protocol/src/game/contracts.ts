/**
 * Surge Protocol - Contracts
 *
 * A contract asks for a number of deliveries in a number of days. Progress is
 * read from the deliveries the courier really made, so nothing has to report it.
 */

export interface Contract {
  name: string;
  /** Faction id */
  issuer: string;
  about: string;
  minTier: number;
  /** Standing the issuer wants to see first */
  minStanding: number;
  days: number;
  deliveries: number;
  /** Only deliveries for the issuer count */
  forIssuer: boolean;
  /** Only deliveries with undamaged cargo count */
  perfect: boolean;
  /** One delivery for any of these factions breaks it */
  rivals: string[];
  /** Extra pay on the issuer's jobs while it runs */
  payBonus: number;
  reward: { credits: number; xp: number; standing: number };
  penalty: { credits: number; standing: number };
}

/** How many can run at the same time */
export const MAX_CONTRACTS = 2;

export const CONTRACTS = {
  NIGHT_SHIFT: {
    name: 'Night Shift',
    issuer: 'fact-union',
    about: 'The Union needs hands for the hours nobody wants. Decent people, decent coffee.',
    minTier: 1, minStanding: 0, days: 3, deliveries: 4, forIssuer: true, perfect: false, rivals: [], payBonus: 0.05,
    reward: { credits: 150, xp: 40, standing: 5 },
    penalty: { credits: 60, standing: 5 },
  },
  GLASS_HANDS: {
    name: 'Glass Hands',
    issuer: 'fact-trauma',
    about: 'Vials, organs, things that were alive this morning. Trauma Team counts every crack.',
    minTier: 1, minStanding: 0, days: 4, deliveries: 3, forIssuer: true, perfect: true, rivals: [], payBonus: 0.05,
    reward: { credits: 220, xp: 50, standing: 6 },
    penalty: { credits: 100, standing: 6 },
  },
  OPEN_ROAD: {
    name: 'Open Road',
    issuer: 'fact-network',
    about: 'The Network wants movement on the grid. It does not care whose package it is.',
    minTier: 1, minStanding: 0, days: 7, deliveries: 10, forIssuer: false, perfect: false, rivals: [], payBonus: 0,
    reward: { credits: 300, xp: 80, standing: 8 },
    penalty: { credits: 80, standing: 4 },
  },
  PREFERRED_COURIER: {
    name: 'Preferred Courier',
    issuer: 'fact-omni',
    about: 'Better pay, a badge, and one small clause: Omnideliver does not share its couriers with the Union.',
    minTier: 2, minStanding: 0, days: 5, deliveries: 6, forIssuer: true, perfect: false, rivals: ['fact-union'], payBonus: 0.15,
    reward: { credits: 450, xp: 100, standing: 10 },
    penalty: { credits: 200, standing: 10 },
  },
  PICKET_LINE: {
    name: 'Picket Line',
    issuer: 'fact-union',
    about: 'Carry for the strikers and nobody else crosses your saddle. Least of all Omnideliver.',
    minTier: 2, minStanding: 20, days: 5, deliveries: 6, forIssuer: true, perfect: false, rivals: ['fact-omni'], payBonus: 0.1,
    reward: { credits: 420, xp: 110, standing: 10 },
    penalty: { credits: 120, standing: 12 },
  },
  STRIPES_ON_RETAINER: {
    name: 'Stripes on Retainer',
    issuer: 'fact-tigers',
    about: 'The Tigers like their courier exclusive. They also like to know where you live.',
    minTier: 2, minStanding: 0, days: 4, deliveries: 4, forIssuer: true, perfect: false, rivals: ['fact-circuit'], payBonus: 0.1,
    reward: { credits: 480, xp: 100, standing: 10 },
    penalty: { credits: 250, standing: 15 },
  },
  QUIET_HANDS: {
    name: 'Quiet Hands',
    issuer: 'fact-circuit',
    about: 'No names, no questions, no work for the Tigers. The Circuit remembers who kept quiet.',
    minTier: 2, minStanding: 20, days: 4, deliveries: 4, forIssuer: true, perfect: false, rivals: ['fact-tigers'], payBonus: 0.1,
    reward: { credits: 600, xp: 130, standing: 10 },
    penalty: { credits: 250, standing: 15 },
  },
} satisfies Record<string, Contract>;

export type ContractCode = keyof typeof CONTRACTS;
export const findContract = (code: string): Contract | undefined =>
  Object.hasOwn(CONTRACTS, code) ? (CONTRACTS as Record<string, Contract>)[code] : undefined;

/** A delivery that succeeded */
export interface Delivery {
  factionId: string | null;
  perfect: boolean;
  /** ISO time */
  at: string;
}

export type ContractStatus = 'ACTIVE' | 'DONE' | 'BROKEN' | 'EXPIRED';

export const breaks = (contract: Contract, factionId: string | null) =>
  factionId !== null && contract.rivals.includes(factionId);
const counts = (contract: Contract, delivery: Delivery) =>
  (!contract.forIssuer || delivery.factionId === contract.issuer) && (!contract.perfect || delivery.perfect);

/** Where a contract stands. `deliveries` must be in the order they were made. */
export function judge(
  contract: Contract, term: { signedAt: string; endsAt: string }, deliveries: Delivery[], now: string
): { status: ContractStatus; value: number } {
  let value = 0;
  for (const delivery of deliveries) {
    if (delivery.at < term.signedAt || delivery.at >= term.endsAt) continue;
    if (breaks(contract, delivery.factionId)) return { status: 'BROKEN', value };
    if (counts(contract, delivery)) value++;
    if (value >= contract.deliveries) return { status: 'DONE', value };
  }
  return { status: now >= term.endsAt ? 'EXPIRED' : 'ACTIVE', value };
}

/** Two contracts that cannot run together, because working for one breaks the other. */
export const conflict = (a: Contract, b: Contract) => breaks(a, b.issuer) || breaks(b, a.issuer);
