/**
 * Mission Service - API layer for mission operations
 *
 * Endpoints:
 * - GET /api/missions/available - List available missions
 * - GET /api/missions/active - Get active mission
 * - POST /api/missions/:id/accept - Accept mission
 * - POST /api/missions/:id/action - Take mission action
 * - POST /api/missions/:id/complete - Complete mission
 * - POST /api/missions/:id/abandon - Abandon mission
 *
 * The API returns database rows; this file converts them to the store's types.
 */

import type {
  ActiveMission,
  MissionCheckpoint,
  MissionDefinition,
  Payout,
  RunWeather,
  Weather,
} from '@/stores/missionStore';
import { api } from './client';

// =============================================================================
// TYPES - API rows
// =============================================================================

interface RawDefinition {
  id: string;
  name: string;
  description: string | null;
  mission_type: string;
  difficulty_rating: number | null;
  danger_warning: string | null;
  tier_minimum: number;
  rating_requirement: number | null;
  time_limit_minutes: number | null;
  /** Limit with the character's current vehicle */
  effective_time_limit?: number;
  /** Pay after district events; only on the mission list */
  effective_credits?: number;
  effective_xp?: number;
  base_credits: number;
  base_xp: number;
  /** The rest is only on the mission list */
  faction?: { id: string; name: string } | null;
  reputation_reward?: number;
  standing_bonus?: number;
  repeat_pay?: number;
  contract_note?: { good: boolean; text: string } | null;
  locked_reason?: string | null;
  daily?: boolean;
  extra?: string | null;
}

interface RawInstance {
  id: string;
  mission_definition_id: string;
  character_id: string;
  started_at: string;
  deadline: string | null;
  time_limit_minutes: number | null;
  cargo_current_condition: number | null;
}

interface RawCheckpoint {
  id: string;
  sequence_order: number;
  checkpoint_type: string;
  title: string | null;
  description: string | null;
  checkpoint_data: Record<string, unknown>;
  is_optional: number;
  is_completed: number;
  success_chance: number | null;
}

// =============================================================================
// TYPES - Responses
// =============================================================================

export type MissionActionType =
  | 'MOVE'
  | 'INTERACT'
  | 'STEALTH'
  | 'COMBAT'
  | 'SKILL_CHECK'
  | 'DIALOGUE'
  | 'USE_ITEM'
  | 'WAIT';

export interface MissionActionRequest {
  actionType: MissionActionType;
  targetId?: string;
  parameters?: Record<string, unknown>;
}

export interface MissionActionResult {
  success: boolean;
  outcome: string;
  details?: Record<string, unknown>;
}

export interface MissionActionResponse {
  result: MissionActionResult;
  checkpoints: MissionCheckpoint[];
  cargoCondition: number;
}

export interface MissionRewards {
  credits: number;
  xp: number;
  ratingChange: number;
  timeBonus: boolean;
  repeatPay: number;
  perfect: boolean;
  cargoCondition: number;
  tierUp: boolean;
  newTier: number;
  reputation: Payout['reputation'];
  war: Payout['war'];
  weather: Payout['weather'];
  extra: Payout['extra'];
}

export interface CompleteMissionRequest {
  outcome: 'SUCCESS' | 'PARTIAL' | 'FAILURE';
  customerRating?: number;
}

export interface CompleteMissionResponse {
  outcome: string;
  deals: Array<{ good: boolean; text: string }>;
  rewards: MissionRewards;
  message: string;
}

export interface AbandonMissionResponse {
  message: string;
  ratingPenalty: number;
}

// =============================================================================
// CONVERSION
// =============================================================================

function toDifficulty(rating: number | null): string {
  const value = rating ?? 5;
  if (value <= 3) return 'easy';
  if (value <= 6) return 'medium';
  if (value <= 8) return 'hard';
  return 'extreme';
}

function toDefinition(raw: RawDefinition): MissionDefinition {
  return {
    id: raw.id,
    title: raw.name,
    description: raw.description ?? '',
    missionType: raw.mission_type,
    difficulty: toDifficulty(raw.difficulty_rating),
    riskLevel: raw.danger_warning ?? 'LOW',
    tierRequired: raw.tier_minimum,
    ratingRequired: raw.rating_requirement ?? 0,
    timeLimit: raw.effective_time_limit ?? raw.time_limit_minutes ?? undefined,
    baseCredits: raw.effective_credits ?? raw.base_credits,
    baseXp: raw.effective_xp ?? raw.base_xp,
    baseReputation: raw.reputation_reward ?? 0,
    faction: raw.faction ?? undefined,
    standingBonus: raw.standing_bonus,
    repeatPay: raw.repeat_pay,
    contractNote: raw.contract_note ?? undefined,
    lockedReason: raw.locked_reason ?? undefined,
    daily: raw.daily,
    extra: raw.extra ?? undefined,
  };
}

function toCheckpoint(raw: RawCheckpoint): MissionCheckpoint {
  return {
    id: raw.id,
    name: raw.title ?? raw.checkpoint_type,
    description: raw.description ?? '',
    sequenceOrder: raw.sequence_order,
    isCompleted: raw.is_completed === 1,
    isOptional: raw.is_optional === 1,
    type: raw.checkpoint_type,
    data: raw.checkpoint_data,
    successChance: raw.success_chance ?? undefined,
  };
}

function toActive(
  instance: RawInstance,
  definition: RawDefinition,
  checkpoints: RawCheckpoint[],
  weather: RunWeather
): ActiveMission {
  return {
    instance: {
      id: instance.id,
      missionId: instance.mission_definition_id,
      characterId: instance.character_id,
      status: 'ACTIVE',
      startedAt: instance.started_at,
      expiresAt: instance.deadline ?? undefined,
    },
    definition: {
      ...toDefinition(definition),
      timeLimit: instance.time_limit_minutes ?? definition.time_limit_minutes ?? undefined,
    },
    checkpoints: checkpoints.map(toCheckpoint),
    weather,
    progress: 0,
    cargoCondition: instance.cargo_current_condition ?? 100,
  };
}

// =============================================================================
// SERVICE
// =============================================================================

export const missionService = {
  /** Missions for the character's tier, with those they cannot take yet last */
  async getAvailable(): Promise<{ missions: MissionDefinition[]; weather: Weather }> {
    const raw = await api.get<{ missions: RawDefinition[]; weather: Weather }>('/missions/available');
    const missions = raw.missions.map(toDefinition);
    return {
      weather: raw.weather,
      missions: [...missions.filter((m) => !m.lockedReason), ...missions.filter((m) => m.lockedReason)],
    };
  },

  /** The mission in progress. `expired` means one just ran out of time. */
  async getActive(): Promise<{ mission: ActiveMission | null; expired: boolean }> {
    const { mission, expired } = await api.get<{
      mission: {
        instance: RawInstance;
        definition: RawDefinition;
        checkpoints: RawCheckpoint[];
        weather: RunWeather;
      } | null;
      expired: boolean;
    }>('/missions/active');
    return {
      mission: mission && toActive(mission.instance, mission.definition, mission.checkpoints, mission.weather),
      expired,
    };
  },

  async accept(missionId: string): Promise<{ mission: ActiveMission; message: string }> {
    const raw = await api.post<{
      instance: RawInstance;
      mission: RawDefinition;
      checkpoints: RawCheckpoint[];
      weather: RunWeather;
      message: string;
    }>(`/missions/${missionId}/accept`);
    return {
      mission: toActive(raw.instance, raw.mission, raw.checkpoints, raw.weather),
      message: raw.message,
    };
  },

  async action(instanceId: string, data: MissionActionRequest): Promise<MissionActionResponse> {
    const raw = await api.post<{
      result: MissionActionResult;
      checkpoints: RawCheckpoint[];
      cargoCondition: number;
    }>(`/missions/${instanceId}/action`, data);
    return { ...raw, checkpoints: raw.checkpoints.map(toCheckpoint) };
  },

  async complete(
    instanceId: string,
    data: CompleteMissionRequest
  ): Promise<CompleteMissionResponse> {
    return api.post(`/missions/${instanceId}/complete`, data);
  },

  /** Abandon an active mission (costs rating) */
  async abandon(instanceId: string): Promise<AbandonMissionResponse> {
    return api.post(`/missions/${instanceId}/abandon`);
  },
};

export default missionService;
