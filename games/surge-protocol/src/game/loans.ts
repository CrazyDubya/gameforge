/**
 * Surge Protocol - Loans
 *
 * Everything a loan costs is known when it is taken: a fixed fee, and a charge
 * for each day it is late. What is owed follows from the dates, so nothing has
 * to run at night. All dates are UTC days (2026-01-31).
 */

export interface Lender {
  name: string;
  /** Faction id, if one is behind it */
  faction: string | null;
  about: string;
  minTier: number;
  minStanding: number;
  /** The most they lend, to a courier with a perfect name */
  max: number;
  /** Share of the amount, paid on top */
  fee: number;
  days: number;
  /** Share of the amount that is added for each day it is late */
  lateFee: number;
  /** Share of every delivery's pay they take while it is late */
  cut: number;
  /** Difficulty of asking for more time */
  askDifficulty: number;
  /** The fight that waits for those who are late */
  collectors?: { encounter: string; name: string };
  /** Jin has an opinion about these */
  corporate?: boolean;
}

export const LENDERS = {
  UNION: {
    name: 'Union Hardship Fund',
    faction: 'fact-union',
    about: 'Members chip in, members get through the month. No fee. They do keep a list.',
    minTier: 1, minStanding: 20, max: 400, fee: 0, days: 7, lateFee: 0.02, cut: 0.25, askDifficulty: 3,
  },
  TIGERS: {
    name: 'Stripes Credit',
    faction: 'fact-tigers',
    about: 'Cash in hand, no forms, no questions. The questions come later.',
    minTier: 1, minStanding: -100, max: 1000, fee: 0.25, days: 4, lateFee: 0.1, cut: 0.4, askDifficulty: 5,
    collectors: { encounter: 'enc-debt', name: 'Tiger collectors' },
  },
  OMNI: {
    name: 'Omnideliver Courier Advance',
    faction: 'fact-omni',
    about: 'Tomorrow\'s pay today, with a friendly reminder every hour.',
    minTier: 2, minStanding: -19, max: 1500, fee: 0.1, days: 10, lateFee: 0.05, cut: 0.3, askDifficulty: 4, corporate: true,
  },
  NAKAMURA: {
    name: 'Nakamura Augment Finance',
    faction: null,
    about: 'Invest in yourself. Move up the tiers. The brochure has a picture of someone running.',
    minTier: 4, minStanding: 0, max: 8000, fee: 0.2, days: 21, lateFee: 0.05, cut: 0.5, askDifficulty: 6, corporate: true,
  },
} satisfies Record<string, Lender>;

export type LenderCode = keyof typeof LENDERS;
export const findLender = (code: string): Lender | undefined =>
  Object.hasOwn(LENDERS, code) ? (LENDERS as Record<string, Lender>)[code] : undefined;

export const MIN_LOAN = 50;
/** Days won by talking, or by beating the collectors */
export const ASK_DAYS = 3;
export const BEATEN_DAYS = 2;
export const REPAID_STANDING = 2;
export const LATE_STANDING = -5;

export const dayOf = (iso: string) => iso.slice(0, 10);
export const addDays = (day: string, days: number) =>
  dayOf(new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString());
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export interface Loan {
  borrowed: number;
  fee: number;
  paid: number;
  dueOn: string;
  /** The day the courier beat the collectors */
  beatenOn: string | null;
}

/** What is owed on a day. Late charges stop once they equal the amount borrowed. */
export function owed(lender: Lender, loan: Loan, today: string) {
  const grace = loan.beatenOn ? addDays(loan.beatenOn, BEATEN_DAYS) : loan.dueOn;
  const dueOn = grace > loan.dueOn ? grace : loan.dueOn;
  const daysLeft = daysBetween(today, dueOn);
  const lateCharge =
    daysLeft < 0 ? Math.min(loan.borrowed, Math.ceil(loan.borrowed * lender.lateFee) * -daysLeft) : 0;
  // Beating the collectors drops charges that may already be paid
  const total = Math.max(0, loan.borrowed + loan.fee + lateCharge - loan.paid);
  return { dueOn, daysLeft, late: daysLeft < 0, lateCharge, total };
}

/** How much of a lender's maximum a courier gets, from the loans they paid back. */
export const trust = (onTime: number, late: number) =>
  Math.min(1, Math.max(0.2, Math.round((0.5 + 0.1 * onTime - 0.15 * late) * 100) / 100));

export const limitOf = (lender: Lender, name: number) => Math.floor((lender.max * name) / 10) * 10;
