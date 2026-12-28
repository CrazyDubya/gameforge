/**
 * Contract Service - API layer for contracts and loans
 *
 * GET /api/contracts returns the overview; every change returns a note on what
 * happened and the new overview.
 */

import { api } from './client';

/** Something that happened to a contract or loan */
export interface DealNote {
  good: boolean;
  text: string;
}

interface FactionRef {
  id: string;
  name: string;
}

export interface Contract {
  code: string;
  name: string;
  issuer: FactionRef;
  about: string;
  days: number;
  deliveries: number;
  /** Only deliveries for the issuer count */
  forIssuer: boolean;
  /** Only undamaged deliveries count */
  perfect: boolean;
  /** One delivery for them breaks it */
  rivals: FactionRef[];
  payBonus: number;
  reward: { credits: number; xp: number; standing: number };
  penalty: { credits: number; standing: number };
  active: { value: number; endsAt: string } | null;
  /** Why you cannot sign it */
  problem: string | null;
}

export interface PastContract {
  id: string;
  name: string;
  status: 'DONE' | 'BROKEN' | 'EXPIRED' | 'QUIT';
  credits: number;
  endedAt: string;
}

export interface Loan {
  id: string;
  name: string;
  borrowed: number;
  fee: number;
  paid: number;
  lateCharge: number;
  owed: number;
  /** UTC day */
  dueOn: string;
  /** Negative when late */
  daysLeft: number;
  late: boolean;
  /** Credits added for each day it is late */
  lateFee: number;
  /** Share of your pay they take while it is late */
  cut: number;
  /** Chance to get more time, or null when you cannot ask */
  askChance: number | null;
  /** Who is waiting for you */
  collectors: string | null;
}

export interface Lender {
  code: string;
  name: string;
  about: string;
  min: number;
  limit: number;
  /** Shares of the amount */
  fee: number;
  lateFee: number;
  cut: number;
  days: number;
  collectors: string | null;
  problem: string | null;
}

export interface Deals {
  credits: number;
  contracts: Contract[];
  pastContracts: PastContract[];
  /** Share of a lender's maximum you can get, from 0.2 to 1 */
  trust: number;
  loans: Loan[];
  lenders: Lender[];
}

interface DealResult {
  note: DealNote;
  overview: Deals;
}

export const contractService = {
  get: () => api.get<Deals>('/contracts'),
  sign: (code: string) => api.post<DealResult>(`/contracts/${code}/sign`),
  quit: (code: string) => api.post<DealResult>(`/contracts/${code}/quit`),
  borrow: (lender: string, amount: number) => api.post<DealResult>('/contracts/loans', { lender, amount }),
  pay: (loanId: string, amount: number) => api.post<DealResult>(`/contracts/loans/${loanId}/pay`, { amount }),
  ask: (loanId: string) => api.post<DealResult>(`/contracts/loans/${loanId}/ask`),
  /** Starts a fight */
  face: (loanId: string) => api.post<{ id: string }>(`/contracts/loans/${loanId}/face`),
};
