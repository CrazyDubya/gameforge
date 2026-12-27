/**
 * Achievement Service - API layer for achievements, titles and rankings
 *
 * - GET /api/achievements
 * - POST /api/achievements/:code/claim and /title - Return the whole state
 * - GET /api/achievements/rankings
 */

import { api } from './client';

export interface Achievement {
  code: string;
  name: string;
  description: string;
  category: string;
  value: number;
  target: number;
  points: number;
  xp: number;
  credits: number;
  title: string | null;
  claimedAt: string | null;
  /** Reached, but not claimed yet */
  ready: boolean;
}

export interface Achievements {
  points: { earned: number; total: number };
  title: { code: string; text: string } | null;
  achievements: Achievement[];
}

export interface RankingBoard {
  stat: string;
  name: string;
  /** The best ten, and you if you are below them */
  entries: Array<{
    rank: number;
    handle: string | null;
    title: string | null;
    tier: number;
    score: number;
    isMe: boolean;
  }>;
}

export const achievementService = {
  get: () => api.get<Achievements>('/achievements'),
  claim: (code: string) => api.post<Achievements>(`/achievements/${code}/claim`),
  setTitle: (code: string | null) => api.post<Achievements>('/achievements/title', { code }),
  getRankings: () => api.get<{ boards: RankingBoard[] }>('/achievements/rankings'),
};
