/**
 * A new player from sign-up to their first pay, on the real schema.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../src/index';
import { createMockEnv, createTestRequest } from '../helpers/mock-env';
import { SqliteD1 } from '../helpers/sqlite-d1';

/* eslint-disable @typescript-eslint/no-explicit-any */

const RUNNER = { PWR: 4, END: 6, AGI: 7, VEL: 8, INT: 4, PRC: 6, RSN: 5, PRE: 5, EMP: 4 };

let db: SqliteD1;
let env: any;
let token: string;

async function call(method: string, path: string, body?: unknown) {
  const response = await app.fetch(
    createTestRequest(method, `/api${path}`, {
      body,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }),
    env
  );
  const json = (await response.json()) as any;
  return { status: response.status, data: json.data, code: json.errors?.[0]?.code };
}

const row = (sql: string) => db.raw.prepare(sql).get() as any;

/** Fix every die: 0.99 always passes a check, 0 always fails it. */
function rollDice(face: 1 | 6) {
  vi.spyOn(Math, 'random').mockReturnValue(face === 6 ? 0.99 : 0);
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((array: any) => array.fill(face - 1));
}

/** Do the next open step of the current mission. */
async function doNextStep(instanceId: string) {
  const { data } = await call('GET', '/missions/active');
  const step = data.mission.checkpoints.find((cp: any) => !cp.is_completed);
  return call('POST', `/missions/${instanceId}/action`, {
    actionType: step.checkpoint_type === 'REACH_LOCATION' ? 'MOVE' : step.checkpoint_type,
    parameters: step.checkpoint_data,
    ...(step.checkpoint_data.target && { targetId: step.checkpoint_data.target }),
  });
}

async function createCourier(overrides: Record<string, unknown> = {}) {
  const created = await call('POST', '/characters', {
    legalName: 'Marcus Chen',
    handle: 'ghost',
    sex: 'NONBINARY',
    age: 27,
    attributes: RUNNER,
    ...overrides,
  });
  return created;
}

async function startPlaying() {
  const { data } = await createCourier();
  token = (await call('POST', `/characters/${data.character.id}/select`)).data.accessToken;
}

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db };
  token = '';
  token = (await call('POST', '/auth/register', {
    email: 'new@example.test',
    password: 'a-long-Passw0rd!',
  })).data.accessToken;
});

afterEach(() => vi.restoreAllMocks());

describe('character creation', () => {
  it('serves the rules the form needs', async () => {
    const { data } = await call('GET', '/characters/creation-options');
    expect(data.attributes.map((a: any) => a.code).sort()).toEqual(Object.keys(RUNNER).sort());
    expect(data.totalPoints).toBe(49);
    for (const build of data.builds) {
      const values = Object.values(build.attributes) as number[];
      expect(values.reduce((a, b) => a + b, 0), build.code).toBe(data.totalPoints);
      expect((await createCourier({ handle: build.code, attributes: build.attributes })).status).toBe(
        build === data.builds[3] ? 400 : 201 // the fourth hits the character limit
      );
    }
  });

  it('gives a new courier attributes, money and a bike', async () => {
    const created = await createCourier();
    expect(created.status).toBe(201);
    expect(row('SELECT COUNT(*) n FROM character_attributes').n).toBe(9);
    expect(row('SELECT primary_currency_balance b FROM character_finances').b).toBe(250);
    expect(created.data.character.active_vehicle_id).toBe(row('SELECT id FROM character_vehicles').id);
  });

  it('rejects bad input and leaves nothing behind', async () => {
    expect((await createCourier({ attributes: { ...RUNNER, PWR: 5 } })).code).toBe('INVALID_ATTRIBUTES');
    expect((await createCourier({ attributes: { ...RUNNER, WIS: 5 } })).code).toBe('INVALID_ATTRIBUTES');
    expect((await createCourier({ attributes: { PWR: 10 } })).code).toBe('INVALID_ATTRIBUTES');
    db.raw.exec("CREATE TRIGGER broken BEFORE INSERT ON character_vehicles BEGIN SELECT RAISE(ABORT, 'no'); END");
    expect((await createCourier()).status).toBe(500);
    expect(row('SELECT COUNT(*) n FROM characters').n).toBe(0);
  });

  it('treats handles as taken whatever their case', async () => {
    await createCourier();
    expect((await createCourier({ handle: 'GHOST' })).code).toBe('HANDLE_TAKEN');
  });
});

describe('missions', () => {
  beforeEach(startPlaying);

  it('offers tier 1 work to a new courier', async () => {
    const { data } = await call('GET', '/missions/available');
    expect(data.missions.filter((m: any) => !m.locked_reason)).toHaveLength(3);
  });

  it('runs a delivery from acceptance to payment', async () => {
    rollDice(6);
    const accepted = await call('POST', '/missions/msn-clinic/accept');
    expect(accepted.status).toBe(201);
    expect(accepted.data.checkpoints).toHaveLength(4);
    const id = accepted.data.instance.id;

    expect((await call('POST', '/missions/msn-noodles/accept')).code).toBe('MISSION_ACTIVE');
    expect((await call('POST', `/missions/${id}/complete`, { outcome: 'SUCCESS' })).code).toBe('OBJECTIVES_INCOMPLETE');

    // Steps go in order
    await call('POST', `/missions/${id}/action`, { actionType: 'MOVE', parameters: { destination: 'hollows_clinic' } });
    expect(row('SELECT SUM(is_completed) n FROM mission_checkpoints').n).toBe(0);

    let last;
    for (let i = 0; i < 4; i++) last = await doNextStep(id);
    expect(last!.data).toMatchObject({ canComplete: true, remainingObjectives: 0, cargoCondition: 100 });

    const done = await call('POST', `/missions/${id}/complete`, { outcome: 'SUCCESS' });
    expect(done.status).toBe(200);
    expect(done.data.rewards.credits).toBe(132); // 120 + 10% for being early
    expect(row('SELECT primary_currency_balance b FROM character_finances').b).toBe(382);
    expect(row('SELECT * FROM characters')).toMatchObject({ total_deliveries: 1, perfect_deliveries: 1 });
    expect(row('SELECT lifetime_xp x FROM characters').x).toBeGreaterThan(0);
    expect(row('SELECT carrier_rating r FROM characters').r).toBeCloseTo(3.03);

    // Not paid twice, and the bike is ready for the next job
    expect((await call('POST', `/missions/${id}/complete`, { outcome: 'SUCCESS' })).status).toBe(404);
    expect(row('SELECT primary_currency_balance b FROM character_finances').b).toBe(382);
    expect((await call('POST', '/missions/msn-clinic/accept')).status).toBe(201);
  });

  it('damages the cargo on a failed check, but allows another try', async () => {
    const id = (await call('POST', '/missions/msn-clinic/accept')).data.instance.id;
    await doNextStep(id);
    rollDice(1);
    // An easier difficulty in the request is ignored
    const failed = await call('POST', `/missions/${id}/action`, {
      actionType: 'SKILL_CHECK', parameters: { skill: 'DRIVING', difficulty: -50 },
    });
    expect(failed.data).toMatchObject({ result: { success: false }, cargoCondition: 90 });
    vi.restoreAllMocks();
    rollDice(6);
    for (let i = 0; i < 3; i++) await doNextStep(id);
    const done = await call('POST', `/missions/${id}/complete`, { outcome: 'SUCCESS' });
    expect(done.data.rewards).toMatchObject({ credits: 118, perfect: false }); // 120 * 0.9 * 1.1
  });

  it('charges one penalty for abandoning', async () => {
    const id = (await call('POST', '/missions/msn-noodles/accept')).data.instance.id;
    expect((await call('POST', `/missions/${id}/abandon`)).status).toBe(200);
    expect((await call('POST', `/missions/${id}/abandon`)).status).toBe(404);
    expect(row('SELECT * FROM characters')).toMatchObject({ carrier_rating: 2.95, failed_deliveries: 1 });
  });

  it('closes an overdue run so the courier can take another', async () => {
    await call('POST', '/missions/msn-noodles/accept');
    db.raw.exec("UPDATE character_missions SET started_at = '2020-01-01T00:00:00.000Z'");
    const { data } = await call('GET', '/missions/active');
    expect(data).toEqual({ mission: null, expired: true });
    expect(row('SELECT status s FROM character_missions').s).toBe('EXPIRED');
    expect((await call('POST', '/missions/msn-noodles/accept')).status).toBe(201);
  });

  it('starts only one mission when two are accepted at once', async () => {
    const results = await Promise.all([
      call('POST', '/missions/msn-noodles/accept'),
      call('POST', '/missions/msn-clinic/accept'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(row('SELECT COUNT(*) n FROM character_missions').n).toBe(1);
  });
});

it('apply_all.sql builds the same tables as the numbered migrations', () => {
  const combined = new (Object.getPrototypeOf(db.raw).constructor)(':memory:');
  combined.exec(readFileSync(join(__dirname, '../../migrations/apply_all.sql'), 'utf8'));
  const columns = (raw: any) =>
    raw
      .prepare(
        `SELECT m.name || '.' || c.name || ' ' || c.type AS col FROM sqlite_master m, pragma_table_info(m.name) c
         WHERE m.type = 'table' ORDER BY col`
      )
      .all()
      .map((r: any) => r.col);
  expect(columns(combined)).toEqual(columns(db.raw));
});
