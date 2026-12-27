/**
 * Combat Service - API layer for fights
 *
 * Endpoints:
 * - GET /api/combat/fights - Open fight, street fights on offer, health and record
 * - POST /api/combat/fights - Start a street fight
 * - POST /api/combat/fights/:id/turn - Do one thing on your turn
 * - POST /api/combat/fights/patch-up - Heal between fights
 */

import { api } from './client';

export type WeaponKind = 'melee' | 'ranged';

export interface Weapon {
  name: string;
  kind: WeaponKind;
  damage: number;
  accuracy: number;
  range?: number;
}

export interface Fighter {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  armor: number;
  weapons: Weapon[];
  guarding: boolean;
  aiming: boolean;
}

export interface FightEvent {
  round: number;
  actorId: string;
  kind: 'move' | 'hit' | 'miss' | 'guard' | 'aim' | 'heal' | 'flee' | 'ability' | 'down' | 'end';
  text: string;
  targetId?: string;
  amount?: number;
}

export interface HealingItem {
  id: string;
  name: string;
  quantity: number;
  healing: number;
}

export interface Fight {
  id: string;
  name: string;
  description: string | null;
  stakes: { xp: number; credits: number };
  isMission: boolean;
  width: number;
  height: number;
  round: number;
  player: Fighter;
  enemies: Fighter[];
  cover: Array<{ x: number; y: number }>;
  canFlee: boolean;
  fleeChance: number;
  moved: boolean;
  acted: boolean;
  /** From the character's track. `problem` says why it cannot be used now. */
  ability: { name: string; description: string; used: boolean; problem: string | null } | null;
  outcome: 'VICTORY' | 'DEFEAT' | 'RETREAT' | null;
  damageDealt: number;
  damageTaken: number;
  log: FightEvent[];
  /** Tiles the player can walk to */
  moves: Array<{ x: number; y: number }>;
  /** Everyone in reach, with the chance to hit in percent */
  attacks: Array<{ targetId: string; weapon: WeaponKind; chance: number }>;
  items: HealingItem[];
  rewards: { xp: number; credits: number; items: Array<{ id: string; name: string }>; bill: number } | null;
}

export type FightAction =
  | { type: 'MOVE'; x: number; y: number }
  | { type: 'ATTACK'; targetId: string; weapon: WeaponKind }
  | { type: 'ITEM'; itemId: string }
  | { type: 'ABILITY' | 'AIM' | 'GUARD' | 'FLEE' | 'END' };

export interface StreetFight {
  id: string;
  name: string;
  description: string | null;
  tier: number;
  xp: number;
  credits: number;
  canFlee: boolean;
  enemies: Array<{ name: string; count: number }>;
  readyAt: string | null;
  locked: boolean;
}

export interface FightOverview {
  active: Fight | null;
  courier: {
    hp: number;
    maxHp: number;
    tier: number;
    credits: number;
    armor: number;
    weapons: Weapon[];
    ability: { name: string; description: string } | null;
    bonus: Record<WeaponKind, number>;
  };
  patchUp: { price: number };
  items: HealingItem[];
  encounters: StreetFight[];
  record: { wins: number; losses: number; escapes: number; dropped: number };
  history: Array<{
    id: string;
    name: string;
    outcome: 'VICTORY' | 'DEFEAT' | 'RETREAT';
    rounds: number;
    dealt: number;
    taken: number;
    endedAt: string;
  }>;
}

export const combatService = {
  getOverview: () => api.get<FightOverview>('/combat/fights'),
  start: (encounterId: string) => api.post<{ fight: Fight }>('/combat/fights', { encounterId }),
  turn: (fightId: string, action: FightAction) =>
    api.post<{ fight: Fight }>(`/combat/fights/${fightId}/turn`, action),
  patchUp: () => api.post<{ hp: number; maxHp: number; price: number }>('/combat/fights/patch-up'),
};
