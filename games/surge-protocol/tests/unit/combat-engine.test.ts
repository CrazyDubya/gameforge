import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  act, attackOptions, createFight, distance, fleeChance, reachableTiles, RuleError, type Fight,
} from '../../src/game/combat/engine';
import { ENEMIES } from '../../src/game/combat/enemies';

const courier = {
  id: 'me', name: 'Ghost', hp: 100, maxHp: 100, armor: 0, evasion: 0, speed: 3, initiative: 9,
  bonus: { melee: 0, ranged: 0 },
  weapons: [
    { name: 'Baton', kind: 'melee' as const, damage: 6, accuracy: 0 },
    { name: 'Pistol', kind: 'ranged' as const, damage: 4, accuracy: 0, range: 4 },
  ],
};

/** Every die shows this face. */
const roll = (face: number) => vi.spyOn(Math, 'random').mockReturnValue((face - 0.5) / 6);

function fight(changes: Partial<typeof courier> = {}, groups = [{ type: 'THUG', count: 1 }], canFlee = true): Fight {
  const f = createFight({ ...courier, ...changes }, groups, canFlee);
  f.cover = [];
  return f;
}
const chance = (f: Fight, weapon: string) => attackOptions(f).find((o) => o.weapon === weapon)?.chance;

afterEach(() => vi.restoreAllMocks());

describe('combat engine', () => {
  it('moves once, only to tiles within reach', () => {
    const f = fight();
    expect(reachableTiles(f).every((p) => distance(p, f.player) <= 3)).toBe(true);
    expect(() => act(f, { type: 'MOVE', x: 7, y: 2 })).toThrow(RuleError);
    act(f, { type: 'MOVE', x: 2, y: 2 });
    expect(reachableTiles(f)).toEqual([]);
    expect(() => act(f, { type: 'MOVE', x: 3, y: 2 })).toThrow(/already moved/);
  });

  it('does not let anyone walk through a fighter', () => {
    const f = fight();
    Object.assign(f.player, { x: 0, y: 0 });
    Object.assign(f.enemies[0]!, { x: 1, y: 0 });
    const tiles = reachableTiles(f);
    expect(tiles).not.toContainEqual({ x: 1, y: 0 });
    expect(tiles).not.toContainEqual({ x: 3, y: 0 });
  });

  it('states the odds that cover, range, aim and guard give', () => {
    const f = fight();
    const enemy = f.enemies[0]!;
    Object.assign(f.player, { x: 0, y: 0 });
    Object.assign(enemy, { x: 3, y: 0 });
    expect(chance(f, 'ranged')).toBe(58); // 7 or more
    expect(chance(f, 'melee')).toBeUndefined();
    f.cover = [{ x: 3, y: 0 }];
    expect(chance(f, 'ranged')).toBe(28); // 9 or more
    f.cover = [];
    enemy.x = 6;
    expect(chance(f, 'ranged')).toBe(28);
    enemy.x = 1;
    expect(chance(f, 'ranged')).toBe(28);
    expect(chance(f, 'melee')).toBe(58);
    f.player.aiming = true;
    expect(chance(f, 'melee')).toBe(92); // 4 or more
    f.player.aiming = false;
    enemy.guarding = true;
    expect(chance(f, 'melee')).toBe(17); // 10 or more
    enemy.guarding = false;
    enemy.evasion = 20;
    expect(chance(f, 'melee')).toBe(3); // only a 12
  });

  it('takes armor off a hit and wins when nobody stands', () => {
    const f = fight();
    const enemy = f.enemies[0]!;
    Object.assign(enemy, { x: 1, y: 2, armor: 3, hp: 10 });
    roll(4); // 8 hits with a margin of 1; damage 8 + 6 + 1 - 3, but only 10 health to lose
    act(f, { type: 'ATTACK', targetId: enemy.id, weapon: 'melee' });
    expect(f).toMatchObject({ outcome: 'VICTORY', damageDealt: 10 });
    expect(enemy.hp).toBe(0);
    expect(() => act(f, { type: 'END' })).toThrow(/over/);
  });

  it('answers once the player has moved and acted', () => {
    const f = fight();
    roll(1); // everyone misses
    act(f, { type: 'MOVE', x: 1, y: 2 });
    expect([f.round, f.enemies[0]!.x]).toEqual([1, 7]);
    act(f, { type: 'GUARD' });
    expect(f).toMatchObject({ round: 2, moved: false, acted: false });
    expect(f.enemies[0]!.x).toBe(4);
    expect(f.player.guarding).toBe(false);
  });

  it('keeps an aim until the shot, through the enemy turn', () => {
    const f = fight();
    roll(1);
    act(f, { type: 'AIM' });
    act(f, { type: 'END' });
    expect(f.player.aiming).toBe(true);
    act(f, { type: 'ATTACK', targetId: 'enemy-1', weapon: 'ranged' });
    expect(f.player.aiming).toBe(false);
  });

  it('heals no further than full health', () => {
    const f = fight({ hp: 90 });
    act(f, { type: 'HEAL', amount: 30, name: 'Medpatch' });
    expect(f.player.hp).toBe(100);
    expect(() => act(fight(), { type: 'HEAL', amount: 30, name: 'Medpatch' })).toThrow(/not hurt/);
  });

  it('lets the player run unless the door is locked', () => {
    const f = fight();
    expect(fleeChance(f)).toBe(58);
    Object.assign(f.enemies[0]!, { x: 1, y: 2 });
    expect(fleeChance(f)).toBe(42);
    roll(6);
    act(f, { type: 'FLEE' });
    expect(f.outcome).toBe('RETREAT');

    const locked = fight({}, undefined, false);
    expect(fleeChance(locked)).toBe(0);
    expect(() => act(locked, { type: 'FLEE' })).toThrow(/no way out/);
  });

  it('gives the quicker side the first turn', () => {
    roll(1);
    expect(fight({ initiative: -5 }).log[0]!.text).toBe('They move first.');
    expect(fight({ initiative: 0 }).log).toEqual([]);
  });

  it('always ends, with nobody sharing a tile', () => {
    for (let i = 0; i < 200; i++) {
      const f = createFight(courier, Object.keys(ENEMIES).slice(0, 5).map((type) => ({ type, count: 1 })), true);
      for (let turn = 0; !f.outcome; turn++) {
        expect(turn).toBeLessThan(200);
        const option = attackOptions(f)[0];
        if (option) act(f, { type: 'ATTACK', targetId: option.targetId, weapon: option.weapon });
        if (!f.outcome) act(f, { type: 'END' });
        const up = [f.player, ...f.enemies].filter((x) => x.hp > 0).map((x) => `${x.x},${x.y}`);
        expect(new Set(up).size).toBe(up.length);
      }
      expect(f.player.hp).toBeGreaterThanOrEqual(0);
    }
  });
});
