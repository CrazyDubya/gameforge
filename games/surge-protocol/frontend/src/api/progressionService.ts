/**
 * Progression Service - API layer for tiers, training and tracks
 *
 * Every request returns the whole state:
 * - GET /api/progression
 * - POST /api/progression/skills/:code and /attributes/:code - Spend a point
 * - POST /api/progression/track and /specialization - Choose, once
 */

import { api } from './client';

export interface PathBonus {
  skill: string;
  amount: number;
}

export interface Path {
  id: string;
  name: string;
  tagline: string | null;
  description: string | null;
  bonuses: PathBonus[];
}

export interface Track extends Path {
  ability: { name: string; description: string } | null;
  specializations: Path[];
}

export interface SkillProgress {
  code: string;
  name: string;
  description: string | null;
  attribute: string | null;
  level: number;
  /** From the track and specialization */
  bonus: number;
  /** The highest level this tier allows */
  cap: number;
  maxLevel: number;
}

export interface AttributeProgress {
  code: string;
  name: string;
  description: string | null;
  value: number;
  max: number;
  /** What it helps with. Empty if nothing uses it yet. */
  uses: string[];
}

export interface Progression {
  tier: number;
  tierName: string | null;
  xp: { total: number; tierStart: number; next: number | null };
  nextTier: { tier: number; name: string; skillPoints: number; attributePoints: number } | null;
  points: { skill: number; attribute: number };
  skills: SkillProgress[];
  attributes: AttributeProgress[];
  trackTier: number;
  specializationTier: number;
  trackId: string | null;
  specializationId: string | null;
  tracks: Track[];
}

export const progressionService = {
  get: () => api.get<Progression>('/progression'),
  trainSkill: (code: string) => api.post<Progression>(`/progression/skills/${code}`),
  trainAttribute: (code: string) => api.post<Progression>(`/progression/attributes/${code}`),
  chooseTrack: (trackId: string) => api.post<Progression>('/progression/track', { trackId }),
  chooseSpecialization: (specializationId: string) =>
    api.post<Progression>('/progression/specialization', { specializationId }),
};
