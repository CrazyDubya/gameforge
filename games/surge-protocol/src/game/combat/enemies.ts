/**
 * The people and machines a courier can fight. combat_encounters.enemy_spawn_groups
 * names these by key.
 */

import type { Weapon } from './engine';

export interface EnemyTemplate {
  name: string;
  hp: number;
  armor: number;
  evasion: number;
  speed: number;
  initiative: number;
  bonus: number;
  weapon: Weapon;
}

export const ENEMIES: Record<string, EnemyTemplate> = {
  THUG: {
    name: 'Street Thug', hp: 20, armor: 0, evasion: 0, speed: 3, initiative: 0, bonus: -1,
    weapon: { name: 'Pipe', kind: 'melee', damage: 1, accuracy: 0 },
  },
  LOOKOUT: {
    name: 'Lookout', hp: 14, armor: 0, evasion: 0, speed: 3, initiative: 1, bonus: -1,
    weapon: { name: 'Zip Gun', kind: 'ranged', damage: -1, accuracy: 0, range: 4 },
  },
  DRONE: {
    name: 'Stray Drone', hp: 11, armor: 1, evasion: 1, speed: 4, initiative: 2, bonus: -1,
    weapon: { name: 'Shock Prod', kind: 'melee', damage: -1, accuracy: 1 },
  },
  TIGER: {
    name: 'Tiger Bruiser', hp: 26, armor: 1, evasion: 0, speed: 3, initiative: 0, bonus: 0,
    weapon: { name: 'Chrome Fists', kind: 'melee', damage: 1, accuracy: 0 },
  },
  GUNNER: {
    name: 'Gunner', hp: 20, armor: 0, evasion: 0, speed: 3, initiative: 1, bonus: 0,
    weapon: { name: 'Machine Pistol', kind: 'ranged', damage: 0, accuracy: 0, range: 4 },
  },
  REPO: {
    name: 'Repo Agent', hp: 28, armor: 2, evasion: 0, speed: 3, initiative: 1, bonus: 0,
    weapon: { name: 'Riot Gun', kind: 'ranged', damage: 1, accuracy: 0, range: 3 },
  },
  COLLECTOR: {
    name: 'The Collector', hp: 60, armor: 2, evasion: 1, speed: 4, initiative: 3, bonus: 2,
    weapon: { name: 'Mono-wire', kind: 'melee', damage: 3, accuracy: 0 },
  },
};
