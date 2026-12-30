/**
 * Drones on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STATS } from '../../src/game/achievements';
import { DRONES, ERRANDS, flyErrand, riskOf, type DroneModel } from '../../src/game/drones';
import app from '../../src/index';
import { createMockEnv, createTestRequest } from '../helpers/mock-env';
import { SqliteD1 } from '../helpers/sqlite-d1';

/* eslint-disable @typescript-eslint/no-explicit-any */

let db: SqliteD1;
let env: any;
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
const run = (sql: string) => db.raw.exec(sql);
const credits = () => row(`SELECT primary_currency_balance AS n FROM character_finances WHERE character_id = '${ghost.id}'`).n;
const setCredits = (n: number) =>
  run(`UPDATE character_finances SET primary_currency_balance = ${n} WHERE character_id = '${ghost.id}'`);
const standing = (faction: string) =>
  row(`SELECT current_value AS n FROM character_reputations WHERE character_id = '${ghost.id}' AND faction_id = '${faction}'`)?.n ?? 0;
const setTier = (tier: number) => run(`UPDATE characters SET current_tier = ${tier} WHERE id = '${ghost.id}'`);

/** 0.99 is good luck everywhere, 0 is bad luck. */
const luck = (good: boolean) => vi.spyOn(Math, 'random').mockReturnValue(good ? 0.99 : 0);
const post = (path: string, body?: unknown) => ghost.call('POST', `/drones/${path}`, body);
const overview = async () => (await ghost.call('GET', '/drones')).data;
const comeHome = () => run("UPDATE courier_errands SET back_at = '2026-01-01T00:00:00.000Z' WHERE status = 'OUT'");
const condition = (id: string) => row(`SELECT condition AS n FROM courier_drones WHERE id = '${id}'`).n;

async function own(model: string): Promise<string> {
  const id = `drone-${model}`;
  run(`INSERT INTO courier_drones (id, character_id, model, name, bought_at) VALUES ('${id}', '${ghost.id}', '${model}', '${model}', '2026-01-01')`);
  return id;
}

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db };
  ghost = await newPlayer('ghost');
  setCredits(5000);
});
afterEach(() => vi.restoreAllMocks());

it('needs a login, and only touches your own drones', async () => {
  const id = await own('MAGPIE');
  const other = await newPlayer('other');
  const routes = [
    ['GET', '/drones'], ['POST', '/drones/buy', { model: 'MAGPIE' }], ['PATCH', `/drones/${id}`, { name: 'Mine' }],
    ['POST', `/drones/${id}/send`, { errand: 'STREET' }],
    ...['follow', 'stay', 'repair', 'sell', 'recall', 'collect'].map((a) => ['POST', `/drones/${id}/${a}`]),
  ] as Array<[string, string, unknown?]>;
  for (const [method, path, body] of routes) {
    expect((await client()(method, path, body)).status, path).toBe(401);
    if (path.includes(id)) expect((await other.call(method, path, body)).status, path).toBe(404);
  }
});

describe('owning drones', () => {
  it('sells one for its price, and no more than you have room for', async () => {
    const [first, second] = await Promise.all([post('buy', { model: 'MAGPIE' }), post('buy', { model: 'MAGPIE' })]);
    expect([first.status, second.status].sort()).not.toEqual([200, 200]);
    expect(credits()).toBe(4400);
    expect((await overview()).drones).toHaveLength(1);
    expect(await post('buy', { model: 'MAGPIE' })).toMatchObject({ status: 400, code: 'NOT_ALLOWED' });
    expect(row("SELECT transaction_type, amount, is_income FROM financial_transactions WHERE transaction_type = 'PURCHASE'"))
      .toMatchObject({ amount: 600, is_income: 0 });
  });

  it('says why you cannot buy one', async () => {
    setCredits(100);
    const { models } = await overview();
    expect(models.map((m: any) => m.problem)).toEqual(['You have ¥100', 'Needs Tier 2', 'Needs Tier 3', 'Needs Tier 3']);
    expect((await post('buy', { model: 'MAGPIE' })).code).toBe('INSUFFICIENT_FUNDS');
    expect((await post('buy', { model: 'toString' })).status).toBe(404);
    expect(credits()).toBe(100);
  });

  it('gives Machinists room for one more', async () => {
    setTier(3);
    expect((await overview()).slots).toBe(2);
    run(`UPDATE characters SET track_id = 'track-machinist' WHERE id = '${ghost.id}'`);
    expect((await overview()).slots).toBe(3);
  });

  it('renames, repairs once and sells for what is left', async () => {
    const id = await own('MAGPIE');
    expect((await ghost.call('PATCH', `/drones/${id}`, { name: '  Pixel ' })).data.overview.drones[0].name).toBe('Pixel');
    expect((await ghost.call('PATCH', `/drones/${id}`, { name: '   ' })).status).toBe(400);
    expect((await post(`${id}/repair`)).code).toBe('NOT_DAMAGED');
    run('UPDATE courier_drones SET condition = 60');
    await Promise.all([post(`${id}/repair`), post(`${id}/repair`)]);
    expect(condition(id)).toBe(100);
    expect(credits()).toBe(4940);
    run('UPDATE courier_drones SET condition = 50');
    await Promise.all([post(`${id}/sell`), post(`${id}/sell`)]);
    expect(credits()).toBe(5090);
    expect((await overview()).drones).toEqual([]);
    expect((await post(`${id}/follow`)).status).toBe(404);
  });

  it('does not repair what you cannot pay', async () => {
    const id = await own('MAGPIE');
    run('UPDATE courier_drones SET condition = 60');
    setCredits(59);
    expect((await post(`${id}/repair`)).code).toBe('INSUFFICIENT_FUNDS');
    expect([credits(), condition(id)]).toEqual([59, 60]);
  });
});

describe('errands', () => {
  it('pays once, when the drone is back', async () => {
    const id = await own('PELICAN');
    luck(true);
    const sent = await post(`${id}/send`, { errand: 'OVERFLOW' });
    expect(sent.data.overview.drones[0].errand).toMatchObject({ name: 'Omnideliver overflow', back: false });
    expect(JSON.stringify(sent.data)).not.toContain('"damage"');
    expect((await post(`${id}/collect`)).code).toBe('AWAY');
    comeHome();
    expect((await overview()).drones[0].errand.back).toBe(true);
    const before = standing('fact-union');
    await Promise.all([post(`${id}/collect`), post(`${id}/collect`)]);
    expect(credits()).toBe(5130);
    expect(condition(id)).toBe(97);
    expect(standing('fact-omni')).toBe(1);
    expect(standing('fact-union')).toBe(before - 3);
    expect((await post(`${id}/collect`)).code).toBe('HOME');
    expect(row("SELECT amount, is_income FROM financial_transactions WHERE transaction_type = 'DRONE'")).toMatchObject({ amount: 130, is_income: 1 });
  });

  it('pays half when there was trouble', async () => {
    const id = await own('MOTH');
    luck(false);
    await post(`${id}/send`, { errand: 'STATIC' });
    comeHome();
    const { data } = await post(`${id}/collect`);
    expect(data.note).toEqual({ good: false, text: 'Listen to the static: +¥37, +15 XP. MOTH ran into trouble and lost 25% condition.' });
    expect(credits()).toBe(5037);
    expect(condition(id)).toBe(75);
  });

  it('gives each errand out once a day, except street photos', async () => {
    const id = await own('MAGPIE');
    luck(true);
    for (const errand of ['CORNER', 'STREET', 'STREET']) {
      expect((await post(`${id}/send`, { errand })).status, errand).toBe(200);
      comeHome();
      await post(`${id}/collect`);
    }
    expect((await overview()).errands.filter((e: any) => e.gone).map((e: any) => e.code)).toEqual(['CORNER']);
    expect(await post(`${id}/send`, { errand: 'CORNER' })).toMatchObject({ status: 409, code: 'GONE' });
  });

  it('does not pay a drone that was called back, and does not give the errand again', async () => {
    const id = await own('MAGPIE');
    await post(`${id}/send`, { errand: 'CORNER' });
    expect((await post(`${id}/recall`)).data.note.good).toBe(false);
    expect(credits()).toBe(5000);
    expect((await post(`${id}/recall`)).code).toBe('HOME');
    expect((await post(`${id}/send`, { errand: 'CORNER' })).code).toBe('GONE');
  });

  it('needs the right drone, in one piece and at home', async () => {
    const id = await own('MAGPIE');
    expect((await post(`${id}/send`, { errand: 'OVERFLOW' })).message).toBe('This needs a Pelican');
    expect((await post(`${id}/send`, { errand: 'constructor' })).status).toBe(404);
    run('UPDATE courier_drones SET condition = 29');
    expect((await post(`${id}/send`, { errand: 'STREET' })).message).toContain('too damaged');
    run('UPDATE courier_drones SET condition = 90');
    await post(`${id}/send`, { errand: 'STREET' });
    for (const action of ['follow', 'repair', 'sell']) expect((await post(`${id}/${action}`)).code, action).toBe('AWAY');
    expect((await post(`${id}/send`, { errand: 'STREET' })).code).toBe('AWAY');
  });

  it('wears the Hornet half as much', () => {
    const wear = (model: DroneModel, roll: number) => flyErrand(ERRANDS.STREET!, model, 0, 0, () => roll).damage;
    expect([wear(DRONES.HORNET, 0.99), wear(DRONES.HORNET, 0)]).toEqual([2, 13]);
    expect([wear(DRONES.MAGPIE, 0.99), wear(DRONES.MAGPIE, 0)]).toEqual([3, 25]);
  });

  it('is safer with Hacking', () => {
    expect(riskOf(ERRANDS.CORNER!, 0)).toBe(25);
    expect(riskOf(ERRANDS.CORNER!, 3)).toBe(16);
    expect(riskOf(ERRANDS.STREET!, 9)).toBe(5);
  });
});

describe('following you', () => {
  const step = (skill: string) => {
    run('DELETE FROM mission_checkpoints');
    run(`INSERT INTO mission_checkpoints (id, mission_instance_id, sequence_order, checkpoint_type, title, checkpoint_data)
         SELECT 'step', id, 1, 'SKILL_CHECK', 'Step', '{"skill":"${skill}","difficulty":7}' FROM character_missions WHERE status = 'IN_PROGRESS'`);
    return row("SELECT id FROM character_missions WHERE status = 'IN_PROGRESS'").id as string;
  };
  const attempt = (id: string, skill: string) =>
    ghost.call('POST', `/missions/${id}/action`, { actionType: 'SKILL_CHECK', parameters: { skill } });

  it('lets one drone follow, and settles who comes along before the job', async () => {
    const magpie = await own('MAGPIE');
    const moth = await own('MOTH');
    await post(`${magpie}/follow`);
    const { data } = await post(`${moth}/follow`);
    expect(data.overview.drones.map((d: any) => d.following)).toEqual([false, true]);
    await ghost.call('POST', '/missions/msn-noodles/accept');
    for (const path of [`${magpie}/follow`, `${moth}/stay`, `${moth}/sell`]) expect((await post(path)).code, path).toBe('ON_THE_JOB');
    expect((await post(`${moth}/send`, { errand: 'STREET' })).code).toBe('ON_THE_JOB');
    // The one at home is free to go
    expect((await post(`${magpie}/send`, { errand: 'STREET' })).status).toBe(200);
  });

  it('helps with checks and gets hurt when they fail', async () => {
    const id = await own('MAGPIE');
    const chance = async () => (await ghost.call('GET', '/missions/active')).data.mission.checkpoints[0].success_chance;
    await ghost.call('POST', '/missions/msn-noodles/accept');
    const run1 = step('DRIVING');
    const alone = await chance();
    run('UPDATE courier_drones SET following = 1');
    expect(await chance()).toBeGreaterThan(alone);
    luck(false);
    const failed = await attempt(run1, 'DRIVING');
    expect(failed.data.result.details.drone).toEqual({ name: 'MAGPIE', bonus: 1, damage: 10 });
    expect(condition(id)).toBe(90);
    expect(failed.data.cargoCondition).toBe(90);
    // Nothing to do with a check it does not help
    step('STEALTH');
    expect((await attempt(run1, 'STEALTH')).data.result.details.drone).toBeNull();
    expect(condition(id)).toBe(90);
    // A wreck does not help
    run('UPDATE courier_drones SET condition = 0');
    step('DRIVING');
    expect(await chance()).toBe(alone);
  });

  it('has the Pelican cushion the cargo', async () => {
    const id = await own('PELICAN');
    await post(`${id}/follow`);
    await ghost.call('POST', '/missions/msn-noodles/accept');
    const mission = step('DRIVING');
    luck(false);
    expect((await attempt(mission, 'DRIVING')).data.cargoCondition).toBe(95);
    expect(condition(id)).toBe(90);
  });

  it('has the Hornet add armor, and wear in the fight', async () => {
    const id = await own('HORNET');
    const start = async () => (await ghost.call('POST', '/combat/fights', { encounterId: 'enc-strays' })).data.fight;
    await post(`${id}/follow`);
    const fight = await start();
    const plain = row(`SELECT COALESCE(SUM(a.armor_value), 0) AS n FROM character_inventory ci
      JOIN armor_definitions a ON a.item_id = ci.item_definition_id WHERE ci.character_id = '${ghost.id}' AND ci.equipped_slot IS NOT NULL`).n;
    expect(fight.player.armor).toBe(plain + 1);
    expect((await post(`${id}/stay`)).code).toBe('ON_THE_JOB');
    luck(true);
    for (let i = 0; i < 40 && condition(id) === 100; i++) {
      await ghost.call('POST', `/combat/fights/${fight.id}/turn`, { type: 'FLEE' });
      await ghost.call('POST', `/combat/fights/${fight.id}/turn`, { type: 'END' });
    }
    expect([95, 75]).toContain(condition(id));
  });
});

it('counts errands and drones for achievements', async () => {
  const id = await own('MAGPIE');
  await post(`${id}/send`, { errand: 'STREET' });
  comeHome();
  await post(`${id}/collect`);
  const { data } = await ghost.call('GET', '/achievements');
  const text = JSON.stringify(data);
  expect(text).toContain('FIRST_FLIGHT');
  expect(row(`SELECT ${STATS.ERRANDS_DONE} AS errands, ${STATS.DRONES_OWNED} AS drones FROM characters c WHERE c.id = '${ghost.id}'`))
    .toEqual({ errands: 1, drones: 1 });
});
