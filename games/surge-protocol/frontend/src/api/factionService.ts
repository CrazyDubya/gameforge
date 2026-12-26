/**
 * Faction Service - API layer for factions and wars
 *
 * Endpoints:
 * - GET /api/factions - List all factions
 * - GET /api/factions/:id - Faction details
 * - GET /api/factions/:id/standing - The character's standing
 * - GET /api/factions/:id/members - Characters by standing
 * - POST /api/factions/:id/join, /leave
 * - GET /api/factions/wars/theater - Wars, districts and what the character can do
 * - POST /api/factions/wars/:warId/contribute - Run an operation
 */

import { api } from './client';

// =============================================================================
// FACTIONS
// =============================================================================

export type ReputationTier = 'HOSTILE' | 'UNFRIENDLY' | 'NEUTRAL' | 'FRIENDLY' | 'ALLIED' | 'REVERED';

export interface FactionSummary {
  id: string;
  code: string;
  name: string;
  tagline: string | null;
  factionType: string;
  description: string | null;
  color: string | null;
  isJoinable: boolean;
  activeWars: number;
  districts: number;
}

export interface FactionLink {
  id: string;
  name: string;
  color: string | null;
}

export interface FactionJob {
  id: string;
  name: string;
  tier: number;
  pay: number;
  requiredReputation: number | null;
  reputationReward: number;
}

export interface FactionDetail {
  faction: Omit<FactionSummary, 'activeWars' | 'districts'>;
  allies: FactionLink[];
  enemies: FactionLink[];
  activeWars: War[];
  districts: Array<{ id: string; name: string; description: string | null }>;
  jobs: FactionJob[];
  stats: { members: number; warsWon: number; warsLost: number };
}

export interface FactionPerk {
  tier: ReputationTier;
  requiredReputation: number;
  description: string;
  isUnlocked: boolean;
}

export interface StandingResponse {
  standing: {
    reputationValue: number;
    reputationTier: ReputationTier;
    isMember: boolean;
    rank: string | null;
    missionsCompleted: number;
    totalGained: number;
    totalLost: number;
  };
  perks: FactionPerk[];
  nextTier: { tier: ReputationTier; requiredReputation: number } | null;
  canJoin: boolean;
  /** Why the character cannot join; null when they can or already have */
  joinProblem: string | null;
  leavePenalty: number;
}

export interface FactionMember {
  handle: string;
  tier: number;
  reputation: number;
  isMember: boolean;
  rank: string | null;
}

// =============================================================================
// WARS
// =============================================================================

export interface WarSide extends FactionLink {
  score: number;
  /** Points the faction's own forces add each hour */
  forcesPerHour: number;
}

export interface War {
  id: string;
  name: string;
  briefing: string | null;
  status: 'ACTIVE' | 'CONCLUDED';
  attacker: WarSide;
  defender: WarSide;
  victoryScore: number;
  winnerId: string | null;
  startedAt: string;
  endsAt: string | null;
  endedAt: string | null;
}

export interface WarObjective {
  id: string;
  name: string;
  description: string | null;
  targetPoints: number;
  bonusPoints: number;
  attackerPoints: number;
  defenderPoints: number;
  capturedBy: string | null;
}

export interface TheaterWar extends War {
  objectives: WarObjective[];
  /** The faction the character fights for */
  mySide: string | null;
  cannotFightReason: string | null;
  myPoints: number;
  myRank: number | null;
  topContributors: Array<{ handle: string; factionId: string; points: number }>;
}

export type OperationType = 'SUPPLY' | 'INTEL' | 'BLOCKADE' | 'SABOTAGE';

export interface WarOperation {
  type: OperationType;
  name: string;
  description: string;
  points: number;
  cost: number;
  skill: string | null;
  /** Percent */
  successChance: number;
}

export interface WarEvent {
  id: string;
  warId: string;
  at: string;
  type: OperationType | 'MISSION';
  points: number;
  handle: string;
  factionName: string;
  factionColor: string | null;
  district: string | null;
  captured: boolean;
}

export interface Theater {
  wars: TheaterWar[];
  districts: Array<{
    id: string;
    name: string;
    description: string | null;
    controlledBy: FactionLink | null;
    isContested: boolean;
  }>;
  events: WarEvent[];
  pastWars: Array<War & { myPayout: number }>;
  operations: WarOperation[];
  cooldownEndsAt: string | null;
  credits: number;
  rules: { creditsPerPoint: number; victoryReputation: number; cooldownMinutes: number };
}

export interface OperationResult {
  success: boolean;
  points: number;
  cost: number;
  district: string | null;
  captured: boolean;
  reputationGained: number;
  factionName: string;
  roll: { roll: number; total: number; difficulty: number } | null;
}

// =============================================================================
// SERVICE
// =============================================================================

export const factionService = {
  async list(): Promise<{ factions: FactionSummary[] }> {
    return api.get('/factions');
  },

  async get(factionId: string): Promise<FactionDetail> {
    return api.get(`/factions/${factionId}`);
  },

  async getStanding(factionId: string): Promise<StandingResponse> {
    return api.get(`/factions/${factionId}/standing`);
  },

  async getMembers(factionId: string, limit = 10): Promise<{ members: FactionMember[]; total: number }> {
    return api.get(`/factions/${factionId}/members`, { params: { limit: String(limit) } });
  },

  async join(factionId: string): Promise<{ message: string }> {
    return api.post(`/factions/${factionId}/join`);
  },

  async leave(factionId: string): Promise<{ message: string; reputationPenalty: number }> {
    return api.post(`/factions/${factionId}/leave`);
  },

  async getTheater(): Promise<Theater> {
    return api.get('/factions/wars/theater');
  },

  async runOperation(
    warId: string,
    contributionType: OperationType,
    objectiveId?: string
  ): Promise<OperationResult> {
    return api.post(`/factions/wars/${warId}/contribute`, { contributionType, objectiveId });
  },
};

export default factionService;
