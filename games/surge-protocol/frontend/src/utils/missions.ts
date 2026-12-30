/** Turn stored missions into the shape the mission components use. */

import type { Mission, MissionDifficulty, MissionType } from '@/types';
import type { ActiveMission, MissionDefinition } from '@/stores/missionStore';

function toType(missionType: string): MissionType {
  if (missionType.startsWith('ESCORT')) return 'escort';
  if (missionType === 'EXTRACTION') return 'extraction';
  if (missionType === 'DATA_TRANSFER' || missionType === 'DEAD_DROP') return 'courier';
  if (missionType === 'INSERTION' || missionType === 'SURVEILLANCE') return 'infiltration';
  if (missionType === 'INTERCEPTION') return 'sabotage';
  return 'delivery';
}

export function toMission(definition: MissionDefinition): Mission {
  return {
    id: definition.id,
    title: definition.title,
    description: definition.description,
    type: toType(definition.missionType),
    difficulty: definition.difficulty as MissionDifficulty,
    status: 'available',
    reward: {
      credits: definition.baseCredits,
      xp: definition.baseXp,
      reputation: definition.baseReputation || undefined,
    },
    employer: definition.faction,
    standingBonus: definition.standingBonus,
    repeatPay: definition.repeatPay,
    contractNote: definition.contractNote,
    lockedReason: definition.lockedReason,
    daily: definition.daily,
    extra: definition.extra,
    timeLimit: definition.timeLimit ? definition.timeLimit * 60 : undefined,
  };
}

export function toActiveMission(active: ActiveMission): Mission {
  return {
    ...toMission(active.definition),
    id: active.instance.id,
    status: 'active',
    deadline: active.instance.expiresAt,
  };
}
