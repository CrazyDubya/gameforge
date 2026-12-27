/**
 * Factions and wars on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../src/index';
import { SaveDataLoader } from '../../src/game/saves/loader';
import { SaveDataSerializer } from '../../src/game/saves/serializer';
import { createMockEnv, createTestRequest } from '../helpers/mock-env';
import { SqliteD1 } from '../helpers/sqlite-d1';

/* eslint-disable @typescript-eslint/no-explicit-any */

let db: SqliteD1;
let env: any;
let broadcasts: any[];
let ghost: Player;

interface Player {
  id: string;
  call: (method: string, path: string, body?: unknown) => Promise<{ status: number; data: any; code?: string; message?: string }>;
}

function client(token = ''): Player['call'] {
  return async (method, path, body) => {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const response = await app.fetch(createTestRequest(method, `/api${path}`, { body, headers }), env);
    const json = (await response.json()) as any;
    return { status: response.status, data: json.data, code: json.errors?.[0]?.code, message: json.errors?.[0]?.message };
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
const war = (id = 'war-dispatch') => row(`SELECT * FROM faction_wars WHERE id = '${id}'`);
const standing = (faction: string, player = ghost) =>
  row(`SELECT * FROM character_reputations WHERE character_id = '${player.id}' AND faction_id = '${faction}'`);
const credits = (player = ghost) =>
  row(`SELECT primary_currency_balance b FROM character_finances WHERE character_id = '${player.id}'`).b;

function setStanding(faction: string, value: number, isMember = 0, player = ghost) {
  db.raw.exec(`INSERT INTO character_reputations (id, character_id, faction_id, current_value, is_member)
    VALUES ('${player.id}-${faction}', '${player.id}', '${faction}', ${value}, ${isMember})`);
}

/** Every die shows this face. */
const rollDice = (face: 1 | 6) => vi.spyOn(Math, 'random').mockReturnValue(face === 6 ? 0.99 : 0);

const operate = (type = 'BLOCKADE', objectiveId?: string, player = ghost, warId = 'war-dispatch') =>
  player.call('POST', `/factions/wars/${warId}/contribute`, { contributionType: type, objectiveId });

/** Let the cooldown run out. */
const rest = () => db.raw.exec("UPDATE war_contributions SET created_at = '2020-01-01T00:00:00.000Z'");

async function deliver(mission: string, player = ghost) {
  rollDice(6);
  const accepted = await player.call('POST', `/missions/${mission}/accept`);
  const id = accepted.data.instance.id;
  for (const step of accepted.data.checkpoints) {
    await player.call('POST', `/missions/${id}/action`, {
      actionType: step.checkpoint_type === 'REACH_LOCATION' ? 'MOVE' : step.checkpoint_type,
      parameters: step.checkpoint_data,
      targetId: step.checkpoint_data.target,
    });
  }
  return player.call('POST', `/missions/${id}/complete`, { outcome: 'SUCCESS' });
}

beforeEach(async () => {
  db = new SqliteD1();
  broadcasts = [];
  env = {
    ...createMockEnv(),
    DB: db,
    WAR_THEATER: {
      idFromName: (name: string) => name,
      get: () => ({ fetch: async (_url: string, init: any) => broadcasts.push(JSON.parse(init.body)) }),
    },
  };
  ghost = await newPlayer('ghost');
});

afterEach(() => vi.restoreAllMocks());

describe('factions', () => {
  it('lists factions with their wars and districts', async () => {
    const { data } = await client()('GET', '/factions');
    expect(data.count).toBe(10);
    expect(data.factions.find((f: any) => f.id === 'fact-omni')).toMatchObject({ activeWars: 1, districts: 2, isJoinable: false });
  });

  it('describes every faction', async () => {
    const { data } = await ghost.call('GET', '/factions');
    for (const { id } of data.factions) {
      expect((await ghost.call('GET', `/factions/${id}`)).status, id).toBe(200);
      expect((await ghost.call('GET', `/factions/${id}/standing`)).status, id).toBe(200);
      expect((await ghost.call('GET', `/factions/${id}/members`)).status, id).toBe(200);
    }
    const union = (await ghost.call('GET', '/factions/fact-union')).data;
    expect(union.enemies).toEqual([expect.objectContaining({ id: 'fact-omni' })]);
    expect(union.activeWars.map((w: any) => w.id)).toEqual(['war-dispatch']);
    expect(union.jobs.map((j: any) => [j.id, j.requiredReputation])).toEqual([['msn-noodles', null], ['msn-underpass', null], ['msn-strike', 20]]);
    expect((await ghost.call('GET', '/factions/nope')).status).toBe(404);
    expect((await ghost.call('GET', '/factions/fact-union/members?limit=-1')).status).toBe(400);
  });

  it('agrees on relationships in both directions', () => {
    const factions = db.raw.prepare('SELECT id, allied_factions a, enemy_factions e FROM factions').all() as any[];
    const byId = new Map(factions.map((f) => [f.id, f]));
    for (const f of factions) {
      for (const id of JSON.parse(f.e)) expect(JSON.parse(byId.get(id).e), `${f.id} and ${id}`).toContain(f.id);
      for (const id of JSON.parse(f.a)) expect(JSON.parse(byId.get(id).a), `${f.id} and ${id}`).toContain(f.id);
    }
  });

  it('lets a trusted courier join once, and charges for leaving', async () => {
    expect((await ghost.call('POST', '/factions/fact-union/join')).code).toBe('INSUFFICIENT_REPUTATION');
    setStanding('fact-union', 25);
    setStanding('fact-tigers', 25);
    setStanding('fact-circuit', 25);
    expect((await ghost.call('POST', '/factions/fact-union/join')).status).toBe(200);
    expect((await ghost.call('POST', '/factions/fact-union/join')).code).toBe('ALREADY_MEMBER');
    expect((await ghost.call('POST', '/factions/fact-omni/join')).code).toBe('NOT_JOINABLE');
    expect((await ghost.call('POST', '/factions/fact-tigers/join')).status).toBe(200);
    expect((await ghost.call('POST', '/factions/fact-circuit/join')).code).toBe('RIVAL_MEMBER');

    const { data } = await ghost.call('GET', '/factions/fact-union/standing');
    expect(data.standing).toMatchObject({ isMember: true, rank: 'INITIATE', reputationTier: 'FRIENDLY' });
    expect(data.nextTier).toEqual({ tier: 'ALLIED', requiredReputation: 60 });

    expect((await ghost.call('POST', '/factions/fact-union/leave')).status).toBe(200);
    expect((await ghost.call('POST', '/factions/fact-union/leave')).code).toBe('NOT_MEMBER');
    expect(standing('fact-union')).toMatchObject({ current_value: 15, current_tier: 'NEUTRAL', is_member: 0 });
  });
});

describe('faction work', () => {
  it('earns standing, which opens trusted jobs and better pay', async () => {
    const before = (await ghost.call('GET', '/missions/available')).data.missions;
    expect(before.find((m: any) => m.id === 'msn-strike').locked_reason).toMatch(/20 standing with Courier's Union/);
    expect((await ghost.call('POST', '/missions/msn-strike/accept')).code).toBe('FACTION_REQUIREMENT');

    const first = await deliver('msn-noodles');
    expect(first.data.rewards.reputation).toEqual([
      expect.objectContaining({ factionId: 'fact-union', change: 7, value: 7 }),
      expect.objectContaining({ factionId: 'fact-omni', change: -2, value: -2 }),
    ]);
    await deliver('msn-noodles');
    const third = await deliver('msn-noodles');
    expect(third.data.rewards.credits).toBe(66); // 60 + early bonus, no standing bonus yet

    const after = (await ghost.call('GET', '/missions/available')).data.missions;
    expect(after.find((m: any) => m.id === 'msn-strike').locked_reason).toBeNull();
    expect(after.find((m: any) => m.id === 'msn-noodles')).toMatchObject({ standing_bonus: 0.05, effective_credits: 63 });
    expect((await deliver('msn-noodles')).data.rewards.credits).toBe(69);
    expect((await ghost.call('GET', '/factions/fact-union/standing')).data.standing.missionsCompleted).toBe(4);
  });

  it('counts in the employer\'s war', async () => {
    const { data } = await deliver('msn-noodles');
    expect(data.rewards.war).toEqual({ warName: 'The Dispatch War', points: 20, captured: false, district: 'Dispatch Yards' });
    expect(war().attacker_score).toBe(20);
    expect((await deliver('msn-clinic')).data.rewards.war).toBeNull(); // Trauma is not at war
  });

  it('still pays when the war cannot be updated', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    db.raw.exec("CREATE TRIGGER broken BEFORE INSERT ON war_contributions BEGIN SELECT RAISE(ABORT, 'no'); END");
    expect((await deliver('msn-noodles')).data.rewards).toMatchObject({ credits: 66, war: null });
  });

  it('costs standing to abandon', async () => {
    const id = (await ghost.call('POST', '/missions/msn-noodles/accept')).data.instance.id;
    await ghost.call('POST', `/missions/${id}/abandon`);
    expect(standing('fact-union').current_value).toBe(-5);
  });
});

describe('war operations', () => {
  it('needs a side', async () => {
    expect((await operate()).code).toBe('NO_AFFILIATION');
    setStanding('fact-union', 20);
    setStanding('fact-omni', 20);
    expect((await operate()).message).toMatch(/equally/);
    expect(war().attacker_score).toBe(0);
  });

  it('puts members on their own side, whatever their standing', async () => {
    setStanding('fact-union', -30, 1);
    setStanding('fact-omni', 50);
    rollDice(6);
    expect((await operate()).data.factionName).toBe("Courier's Union");
  });

  it('scores a success and makes an enemy', async () => {
    setStanding('fact-union', 20);
    rollDice(6);
    const { data } = await operate('BLOCKADE', 'war-dispatch-2');
    expect(data).toMatchObject({ success: true, points: 30, district: 'The Hollows', captured: false });
    expect(war()).toMatchObject({ attacker_score: 30, defender_score: 0 });
    expect(row("SELECT attacker_points p FROM war_objectives WHERE id = 'war-dispatch-2'").p).toBe(30);
    expect(standing('fact-union').current_value).toBe(22);
    expect(standing('fact-omni').current_value).toBe(-1);
    expect(broadcasts).toEqual([{ type: 'WAR_UPDATE', payload: { warId: 'war-dispatch', characterId: ghost.id } }]);
  });

  it('gives nothing for a failure, but starts the cooldown', async () => {
    setStanding('fact-union', 20);
    rollDice(1);
    expect((await operate()).data).toMatchObject({ success: false, points: 0, reputationGained: 0 });
    const again = await operate();
    expect([again.status, again.code]).toEqual([429, 'ON_COOLDOWN']);
    expect(war().attacker_score).toBe(0);
    expect(standing('fact-union').current_value).toBe(20);
  });

  it('allows one operation when several are sent at once', async () => {
    setStanding('fact-union', 20);
    const results = await Promise.all([operate('SUPPLY'), operate('SUPPLY'), operate('SUPPLY')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 429, 429]);
    expect(war().attacker_score).toBe(20);
    expect(credits()).toBe(150);
    expect(db.raw.prepare('SELECT amount a, is_income i, balance_after b FROM financial_transactions').all()).toEqual([{ a: 100, i: 0, b: 150 }]);
  });

  it('does not sell supplies on credit, or take a score from the request', async () => {
    setStanding('fact-union', 20);
    db.raw.exec('UPDATE character_finances SET primary_currency_balance = 99');
    expect((await operate('SUPPLY')).code).toBe('INSUFFICIENT_FUNDS');
    expect([credits(), war().attacker_score]).toEqual([99, 0]);
    expect((await ghost.call('POST', '/factions/wars/war-dispatch/contribute', { contributionType: 'MISSION', value: 1000 })).status).toBe(400);
    expect((await operate('SABOTAGE', 'war-chrome-1')).code).toBe('OBJECTIVE_CLOSED');
  });

  it('captures a district once, with its bonus and control', async () => {
    setStanding('fact-union', 20);
    rollDice(6);
    db.raw.exec("UPDATE war_objectives SET attacker_points = 180 WHERE id = 'war-dispatch-1'");
    expect((await operate()).data).toMatchObject({ captured: true, district: 'Dispatch Yards' });
    expect(war().attacker_score).toBe(130);
    expect(row("SELECT controlling_faction_id f FROM regions WHERE id = 'reg-dispatch'").f).toBe('fact-union');
    rest();
    expect((await operate('BLOCKADE', 'war-dispatch-1')).code).toBe('OBJECTIVE_CLOSED');
    expect((await operate()).data).toMatchObject({ captured: false, district: 'The Hollows' });
    expect(war().attacker_score).toBe(160);
  });
});

describe('how wars end', () => {
  it('pays the winning side once and starts another war', async () => {
    const rival = await newPlayer('rival');
    setStanding('fact-union', 20);
    setStanding('fact-omni', 20, 0, rival);
    rollDice(6);
    await operate('BLOCKADE', undefined, rival);
    db.raw.exec("UPDATE faction_wars SET attacker_score = 980 WHERE id = 'war-dispatch'");
    await operate();
    expect(war()).toMatchObject({ status: 'CONCLUDED', winner_faction_id: 'fact-union' });
    expect(credits()).toBe(310); // 250 + 30 points * 2
    expect(credits(rival)).toBe(250);
    expect(standing('fact-union').current_value).toBe(27); // 20 + 2 + 5

    await Promise.all([1, 2, 3].map(() => ghost.call('GET', '/factions/wars/active')));
    expect(credits()).toBe(310);
    expect(db.raw.prepare('SELECT character_id c, amount a, balance_after b, description d FROM financial_transactions').all()).toEqual([
      { c: ghost.id, a: 60, b: 310, d: 'War spoils: The Dispatch War' },
    ]);
    expect((await operate()).code).toBe('WAR_NOT_FOUND');

    const { data } = await ghost.call('GET', '/factions/wars/theater');
    expect(data.wars).toHaveLength(2);
    expect(data.wars.map((w: any) => w.objectives.length)).toEqual([3, 3]);
    expect(data.pastWars[0]).toMatchObject({ id: 'war-dispatch', winnerId: 'fact-union', myPayout: 60 });
    // The new war is between factions that are not already fighting
    const sides = data.wars.flatMap((w: any) => [w.attacker.id, w.defender.id]);
    expect(new Set(sides).size).toBe(4);
  });

  it('lets the factions fight on their own, and ends on time', async () => {
    db.raw.exec("UPDATE faction_wars SET last_tick_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-10 hours', '-5 minutes')");
    await Promise.all([1, 2, 3].map(() => ghost.call('GET', '/factions/wars/active')));
    expect(war()).toMatchObject({ attacker_score: 20, defender_score: 40 });

    db.raw.exec("UPDATE faction_wars SET attacker_score = 7, defender_score = 7, ends_at = '2020-01-01T00:00:00Z' WHERE id = 'war-dispatch'");
    await ghost.call('GET', '/factions/wars/active');
    expect(war()).toMatchObject({ status: 'CONCLUDED', winner_faction_id: null, defender_score: 7 });
  });

  it('keeps finding a next war', async () => {
    for (let i = 0; i < 8; i++) {
      db.raw.exec("UPDATE faction_wars SET ends_at = '2020-01-01T00:00:00Z' WHERE status = 'ACTIVE'");
      expect((await ghost.call('GET', '/factions/wars/active')).data.count).toBe(2);
    }
    expect(row('SELECT COUNT(DISTINCT attacker_faction_id || defender_faction_id) n FROM faction_wars').n).toBeGreaterThan(4);
  });
});

it('does not expose the war object to requests', async () => {
  for (const path of ['/api/wars/global/broadcast', '/api/wars/war-dispatch/end', '/ws/war-theater', '/ws/war/war-dispatch']) {
    const response = await app.fetch(createTestRequest('GET', path), env);
    expect([404, 426], path).toContain(response.status);
  }
  expect(broadcasts).toEqual([]);
});

it('saves and restores standing', async () => {
  setStanding('fact-union', 42, 1);
  const saves = new SaveDataSerializer(db as any);
  const [core, reputation] = await Promise.all([
    saves.serializeCharacterCore(ghost.id, 'save'),
    saves.serializeReputation(ghost.id, 'save'),
  ]);
  db.raw.exec("UPDATE character_reputations SET current_value = -80, current_tier = 'HOSTILE', is_member = 0");
  await new SaveDataLoader(db as any).restoreCharacterState(ghost.id, {
    success: true,
    restoredData: { character: JSON.parse(core.data), reputation: JSON.parse(reputation.data) },
  } as any);
  expect(standing('fact-union')).toMatchObject({ current_value: 42, is_member: 1 });
});
