/**
 * Tiers, training, tracks and their fight abilities on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../src/index';
import { addCharacterXP, getSkillCheckData } from '../../src/db';
import { TRACK_ABILITIES } from '../../src/game/combat/abilities';
import { createMockEnv, createTestRequest } from '../helpers/mock-env';
import { SqliteD1 } from '../helpers/sqlite-d1';

/* eslint-disable @typescript-eslint/no-explicit-any */

let db: SqliteD1;
let env: any;
let ghost: Player;

interface Player {
  id: string;
  call: (method: string, path: string, body?: unknown) => Promise<{ status: number; data: any; code?: string }>;
}

function client(token = ''): Player['call'] {
  return async (method, path, body) => {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const response = await app.fetch(createTestRequest(method, `/api${path}`, { body, headers }), env);
    const json = (await response.json()) as any;
    return { status: response.status, data: json.data, code: json.errors?.[0]?.code };
  };
}

async function newPlayer(handle: string): Promise<Player> {
  const user = await client()('POST', '/auth/register', { email: `${handle}@example.test`, password: 'a-long-Passw0rd!' });
  const { data } = await client(user.data.accessToken)('POST', '/characters', {
    legalName: 'Marcus Chen', handle, sex: 'MALE', age: 27,
    attributes: { PWR: 4, END: 6, AGI: 7, VEL: 8, INT: 4, PRC: 6, RSN: 5, PRE: 5, EMP: 4 },
  });
  const id = data.character.id;
  const selected = await client(user.data.accessToken)('POST', `/characters/${id}/select`);
  return { id, call: client(selected.data.accessToken) };
}

const row = (sql: string) => db.raw.prepare(sql).get() as any;
const me = () => row(`SELECT * FROM characters WHERE id = '${ghost.id}'`);
const setTier = (n: number) => db.raw.exec(`UPDATE characters SET current_tier = ${n} WHERE id = '${ghost.id}'`);
const progress = async () => (await ghost.call('GET', '/progression')).data;
const train = (kind: 'skills' | 'attributes', code: string) => ghost.call('POST', `/progression/${kind}/${code}`);
const track = (trackId: string) => ghost.call('POST', '/progression/track', { trackId });
const specialize = (specializationId: string) => ghost.call('POST', '/progression/specialization', { specializationId });
const roll = (face: number) => vi.spyOn(Math, 'random').mockReturnValue((face - 0.5) / 6);

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db, UNFINISHED_API: undefined };
  ghost = await newPlayer('ghost');
});

afterEach(() => vi.restoreAllMocks());

describe('tiers', () => {
  it('are only shown to a logged-in character, and nobody can add experience', async () => {
    expect((await client()('GET', '/progression')).status).toBe(401);
    expect((await client()('POST', '/progression/skills/MELEE')).status).toBe(401);
    expect((await ghost.call('POST', '/progression/character/experience/add', { amount: 5000 })).status).toBe(404);
    expect((await client()('GET', '/abilities')).status).toBe(404);
  });

  it('give points as experience grows', async () => {
    expect(await progress()).toMatchObject({
      tier: 1, tierName: 'Applicant', xp: { total: 0, tierStart: 0, next: 100 }, points: { skill: 0, attribute: 0 },
      nextTier: { tier: 2, skillPoints: 2, attributePoints: 1 },
    });
    expect((await train('skills', 'MELEE')).code).toBe('NO_POINTS');
    await addCharacterXP(db as any, ghost.id, 260);
    expect(await progress()).toMatchObject({ tier: 3, points: { skill: 5, attribute: 3 }, xp: { tierStart: 250, next: 500 } });
  });

  it('keep both rewards when two arrive at once', async () => {
    await Promise.all([1, 2].map(() => addCharacterXP(db as any, ghost.id, 40)));
    expect(me()).toMatchObject({ current_xp: 80, lifetime_xp: 80 });
  });

  it('have a top', async () => {
    setTier(10);
    expect(await progress()).toMatchObject({ nextTier: null, xp: { next: null }, points: { skill: 28, attribute: 20 } });
  });
});

describe('training', () => {
  it('raises a skill, helps its checks and uses up the point', async () => {
    setTier(2);
    const before = (await getSkillCheckData(db as any, ghost.id, 'HACKING'))!.totalBonus;
    const { data } = await train('skills', 'HACKING');
    expect(data.points.skill).toBe(1);
    expect(data.skills.find((s: any) => s.code === 'HACKING')).toMatchObject({ level: 1, cap: 2 });
    expect((await getSkillCheckData(db as any, ghost.id, 'HACKING'))!.totalBonus).toBe(before + 1);
  });

  it('stops a skill at the tier', async () => {
    setTier(3);
    for (let i = 0; i < 3; i++) expect((await train('skills', 'MELEE')).status).toBe(200);
    expect((await train('skills', 'MELEE')).code).toBe('AT_LIMIT');
    expect((await progress()).points.skill).toBe(2);
  });

  it('cannot spend a point twice', async () => {
    setTier(2);
    const skills = await Promise.all(['MELEE', 'HACKING', 'DRIVING', 'STEALTH'].map((code) => train('skills', code)));
    expect(skills.filter((r) => r.status === 200)).toHaveLength(2);
    const attributes = await Promise.all(['AGI', 'PWR', 'INT'].map((code) => train('attributes', code)));
    expect(attributes.filter((r) => r.status === 200)).toHaveLength(1);
    expect((await progress()).points).toEqual({ skill: 0, attribute: 0 });
  });

  it('raises attributes up to their limit, and endurance adds health', async () => {
    setTier(10);
    expect((await train('attributes', 'END')).status).toBe(200);
    expect(me()).toMatchObject({ max_health: 110, current_health: 110 });
    await train('attributes', 'VEL');
    await train('attributes', 'VEL');
    expect((await train('attributes', 'VEL')).code).toBe('AT_LIMIT');
    expect(me().max_health).toBe(110);
  });

  it('refuses what does not exist, and trains what conversations use', async () => {
    setTier(5);
    expect((await train('attributes', 'EMP')).status).toBe(200);
    expect((await train('attributes', 'XYZ')).status).toBe(404);
    expect((await train('skills', 'XYZ')).status).toBe(404);
    expect((await progress()).points).toEqual({ skill: 10, attribute: 5 });
  });
});

describe('tracks', () => {
  it('open at tier 3, once', async () => {
    expect((await track('track-vector')).code).toBe('TIER_REQUIREMENT');
    setTier(3);
    expect((await track('track-nowhere')).status).toBe(404);
    const before = (await getSkillCheckData(db as any, ghost.id, 'DRIVING'))!.totalBonus;
    expect((await track('track-vector')).data.trackId).toBe('track-vector');
    expect((await getSkillCheckData(db as any, ghost.id, 'DRIVING'))!.totalBonus).toBe(before + 2);
    expect((await track('track-sentinel')).code).toBe('ALREADY_CHOSEN');
  });

  it('lead to a specialization of the same track at tier 6', async () => {
    setTier(3);
    await track('track-vector');
    expect((await specialize('spec-slipstream')).code).toBe('TIER_REQUIREMENT');
    setTier(6);
    expect((await specialize('spec-phantom')).status).toBe(404);
    expect((await specialize('spec-slipstream')).status).toBe(200);
    expect((await specialize('spec-pilot')).code).toBe('ALREADY_CHOSEN');
    expect((await progress()).skills.find((s: any) => s.code === 'DRIVING').bonus).toBe(5);
  });

  it('all give bonuses to skills that exist, and an ability', async () => {
    const { tracks, skills } = await progress();
    const names = skills.map((s: any) => s.name);
    expect(tracks).toHaveLength(5);
    for (const t of tracks) {
      expect(t.ability, t.id).not.toBeNull();
      expect(t.specializations).toHaveLength(3);
      for (const path of [t, ...t.specializations]) {
        expect(path.bonuses.length, path.id).toBeGreaterThan(0);
        for (const b of path.bonuses) expect(names).toContain(b.skill);
      }
    }
  });
});

describe('abilities in a fight', () => {
  const fightAs = async (trackId: string | null) => {
    setTier(3);
    if (trackId) await track(trackId);
    roll(4);
    return (await ghost.call('POST', '/combat/fights', { encounterId: 'enc-toll' })).data.fight;
  };
  const turn = (fight: any, body: unknown) => ghost.call('POST', `/combat/fights/${fight.id}/turn`, body);

  it('need a track', async () => {
    const fight = await fightAs(null);
    expect(fight.ability).toBeNull();
    expect((await turn(fight, { type: 'ABILITY' })).status).toBe(400);
  });

  it('work once and leave the action', async () => {
    const fight = await fightAs('track-sentinel');
    expect(fight.ability).toMatchObject({ code: 'BRACE', used: false, problem: null });
    const { data } = await turn(fight, { type: 'ABILITY' });
    expect(data.fight).toMatchObject({ acted: false, player: { guarding: true }, ability: { used: true } });
    expect((await turn(fight, { type: 'ABILITY' })).status).toBe(400);
  });

  it('Burst gives a second move', async () => {
    const fight = await fightAs('track-vector');
    expect((await turn(fight, { type: 'ABILITY' })).status).toBe(400);
    const moved = (await turn(fight, { type: 'MOVE', ...fight.moves[0] })).data.fight;
    expect(moved.moves).toEqual([]);
    expect((await turn(fight, { type: 'ABILITY' })).data.fight.moves.length).toBeGreaterThan(0);
  });

  it('Glitch costs the nearest enemy one turn', async () => {
    const fight = await fightAs('track-netweaver');
    await turn(fight, { type: 'ABILITY' });
    const first = (await turn(fight, { type: 'END' })).data.fight;
    expect(first.log.filter((e: any) => e.text.endsWith('loses a turn.'))).toHaveLength(1);
    const second = (await turn(fight, { type: 'END' })).data.fight;
    expect(second.log.filter((e: any) => e.text.endsWith('loses a turn.'))).toHaveLength(1);
  });

  it('Talk down ends the fight when the last enemy gives up', async () => {
    const fight = await fightAs('track-interface');
    expect((await turn(fight, { type: 'ABILITY' })).status).toBe(400);
    const enemies = JSON.parse(row('SELECT enemy_participants e FROM combat_instances').e).map((e: any, i: number) => ({ ...e, hp: i ? 0 : 5 }));
    db.raw.prepare('UPDATE combat_instances SET enemy_participants = ?').run(JSON.stringify(enemies));
    const { data } = await turn(fight, { type: 'ABILITY' });
    expect(data.fight).toMatchObject({ outcome: 'VICTORY', rewards: { xp: 15 } });
  });

  it('Overclock adds damage to one hit', async () => {
    const hitFor = async (boost: boolean) => {
      const { createFight, act } = await import('../../src/game/combat/engine');
      const fighter = {
        id: 'me', name: 'Me', hp: 100, maxHp: 100, armor: 0, evasion: 0, speed: 3, initiative: 9,
        bonus: { melee: 9, ranged: 9 }, weapons: [{ name: 'Gun', kind: 'ranged' as const, damage: 1, accuracy: 0, range: 9 }],
      };
      const fight = createFight(fighter, [{ type: 'THUG', count: 1 }], true, TRACK_ABILITIES['track-machinist']);
      if (boost) act(fight, { type: 'ABILITY' });
      act(fight, { type: 'ATTACK', targetId: 'enemy-1', weapon: 'ranged' });
      expect(fight.player.overclocked ?? false).toBe(false);
      return fight.log.find((e) => e.kind === 'hit' && e.actorId === 'me')!.amount!;
    };
    roll(4);
    expect((await hitFor(true)) - (await hitFor(false))).toBe(8);
  });
});
