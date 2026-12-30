/** Balance Service - What players do next to what the numbers should do, for operators */

import { api } from './client';

export interface Checks {
  tries: number;
  /** Shares from 0 to 1 */
  passed: number;
  expected: number;
}

export interface BalanceTier {
  expected: {
    tier: number;
    pass: number;
    perfect: number;
    cargo: number;
    payPerJob: number;
    xpPerJob: number;
    jobsToNext: number | null;
  };
  jobs: { runs: number; delivered: number; pay: number | null; cargo: number | null; perfect: number | null } | null;
  reached: { couriers: number; days: number; runs: number } | null;
  wealth: { couriers: number; held: number; earned: number; spent: number } | null;
}

export interface BalanceReport {
  since: string;
  checks: { byTier: Array<Checks & { tier: number }>; bySkill: Array<Checks & { skill: string }> };
  tiers: BalanceTier[];
  missions: Array<{ name: string; tier: number; runs: number; couriers: number; delivered: number; pay: number | null }>;
  fights: Array<{
    name: string; tier: number | null; fights: number; won: number; lost: number; fled: number; rounds: number; healthLost: number;
  }>;
  errands: Array<{ name: string; drone: string; trips: number; trouble: number; profit: number }>;
  loans: Array<{ name: string; taken: number; borrowed: number; onTime: number; late: number }>;
  contracts: Array<{ name: string; signed: number; done: number; broken: number; expired: number }>;
  money: Array<{ type: string; income: number; spent: number }>;
}

export const BALANCE_DAYS = [7, 30, 90] as const;
export type BalanceDays = (typeof BALANCE_DAYS)[number];

export const balanceService = {
  get: (days: BalanceDays) => api.get<BalanceReport>(`/balance?days=${days}`),
};
