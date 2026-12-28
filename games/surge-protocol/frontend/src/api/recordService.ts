/** Record Service - What your courier did in the last days */

import { api } from './client';

export interface RecordDay {
  day: string;
  delivered: number;
  failed: number;
  income: number;
  spent: number;
}

export interface CourierRecord {
  days: RecordDay[];
  money: Array<{ type: string; income: number; spent: number }>;
  jobs: Array<{ name: string; tries: number; delivered: number; pay: number }>;
  weather: Array<{ code: string; name: string; tries: number; delivered: number }>;
}

export const RECORD_DAYS = [7, 14, 30] as const;
export type RecordDays = (typeof RECORD_DAYS)[number];

export const recordService = {
  get: (days: RecordDays) => api.get<CourierRecord>(`/analytics?days=${days}`),
};
