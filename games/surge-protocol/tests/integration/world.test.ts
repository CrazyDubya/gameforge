/**
 * Weather, daily jobs, settings and records on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { weatherNow } from '../../src/game/weather';
import app from '../../src/index';
import { createMockEnv, createTestRequest } from '../helpers/mock-env';
import { SqliteD1 } from '../helpers/sqlite-d1';

/* eslint-disable @typescript-eslint/no-explicit-any */

let db: SqliteD1;
let env: any;
let ghost: Player;

interface Player {
  id: string;
  tokens: { accessToken: string; refreshToken: string };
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

const PASSWORD = 'a-long-Passw0rd!';

async function newPlayer(handle: string): Promise<Player> {
  const user = await client()('POST', '/auth/register', { email: `${handle}@example.test`, password: PASSWORD });
  const { data } = await client(user.data.accessToken)('POST', '/characters', {
    legalName: 'Marcus Chen', handle, sex: 'MALE', age: 27,
    attributes: { PWR: 4, END: 6, AGI: 7, VEL: 8, INT: 4, PRC: 6, RSN: 5, PRE: 5, EMP: 4 },
  });
  const id = data.character.id;
  const selected = await client(user.data.accessToken)('POST', `/characters/${id}/select`);
  return { id, tokens: selected.data, call: client(selected.data.accessToken) };
}

const row = (sql: string) => db.raw.prepare(sql).get() as any;
const run = (sql: string) => db.raw.exec(sql);
const weather = (code: string) => vi.mocked(weatherNow).mockReturnValue(code as any);
const luck = (good: boolean) => vi.spyOn(Math, 'random').mockReturnValue(good ? 0.99 : 0);
const board = async (player = ghost) => (await player.call('GET', '/missions/available')).data;
const daily = async (player = ghost) => (await board(player)).missions.filter((m: any) => m.daily);

/** Do every step of a mission; fights are won off screen. */
async function deliver(id: string, player = ghost) {
  const accepted = await player.call('POST', `/missions/${id}/accept`);
  expect(accepted.status, accepted.message).toBe(201);
  const runId = accepted.data.instance.id;
  luck(true);
  for (const step of accepted.data.checkpoints) {
    const data = step.checkpoint_data;
    if (step.checkpoint_type === 'COMBAT') run(`UPDATE mission_checkpoints SET is_completed = 1 WHERE id = '${step.id}'`);
    else {
      await player.call('POST', `/missions/${runId}/action`, {
        actionType: step.checkpoint_type === 'REACH_LOCATION' ? 'MOVE' : step.checkpoint_type, targetId: data.target, parameters: data,
      });
    }
  }
  return player.call('POST', `/missions/${runId}/complete`, { outcome: 'SUCCESS' });
}

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db };
  ghost = await newPlayer('ghost');
});
afterEach(() => {
  vi.restoreAllMocks();
  weather('CLEAR');
});

describe('weather', () => {
  it('is on the mission board, with what comes next', async () => {
    weather('STORM');
    const data = await board();
    expect(data.weather).toMatchObject({ code: 'STORM', name: 'Storm', pay: 0.2 });
    expect(data.weather.forecast).toHaveLength(4);
    expect(Date.parse(data.weather.until)).toBeGreaterThan(Date.now());
    expect((await client()('GET', '/world/weather')).data.code).toBe('STORM');
  });

  it('pays more and makes the checks harder, as it was at the start', async () => {
    const before = (await board()).missions.find((m: any) => m.id === 'msn-clinic');
    const chance = (data: any) => data.checkpoints.find((s: any) => s.checkpoint_type === 'SKILL_CHECK').success_chance;
    const calm = await ghost.call('POST', '/missions/msn-clinic/accept');
    run('DELETE FROM mission_checkpoints; DELETE FROM mission_log; DELETE FROM character_missions');

    weather('STORM');
    const after = (await board()).missions.find((m: any) => m.id === 'msn-clinic');
    expect(after.effective_credits).toBe(Math.round(before.base_credits * 1.2));
    const wild = await ghost.call('POST', '/missions/msn-clinic/accept');
    expect(wild.data.weather).toMatchObject({ code: 'STORM', effects: expect.arrayContaining(['Driving checks +2 difficulty']) });
    expect(chance(wild.data)).toBeLessThan(chance(calm.data));

    // The sky clears, but not for this run
    weather('CLEAR');
    const active = (await ghost.call('GET', '/missions/active')).data.mission;
    expect(active.weather.code).toBe('STORM');
    expect(chance(active)).toBe(chance(wild.data));
    run('UPDATE mission_checkpoints SET is_completed = 1');
    const paid = await ghost.call('POST', `/missions/${active.instance.id}/complete`, { outcome: 'SUCCESS' });
    expect(paid.data.rewards.weather).toEqual({ name: 'Storm', bonus: 0.2 });
    expect(paid.data.rewards.credits).toBe(Math.floor(120 * 1.1 * 1.2)); // early bonus, storm
  });

  it('rolls against the harder difficulty, and acid rain eats the cargo', async () => {
    weather('ACID_RAIN');
    const { data } = await ghost.call('POST', '/missions/msn-clinic/accept');
    const act = (body: unknown) => ghost.call('POST', `/missions/${data.instance.id}/action`, body);
    await act({ actionType: 'INTERACT', targetId: 'supplies' });
    luck(false);
    const failed = await act({ actionType: 'SKILL_CHECK', parameters: { skill: 'DRIVING', difficulty: 1 } });
    expect(failed.data.result.details).toMatchObject({ difficulty: 5, cargoDamage: 15 });
    expect(failed.data.cargoCondition).toBe(85);
  });

  it('makes drones riskier', async () => {
    const risk = async () => (await ghost.call('GET', '/drones')).data.errands.find((e: any) => e.code === 'CORNER').risk;
    const calm = await risk();
    weather('STORM');
    expect(await risk()).toBe(calm + 25);
  });

  it('counts deliveries in foul weather', async () => {
    const value = async () =>
      (await ghost.call('GET', '/achievements')).data.achievements.find((a: any) => a.code === 'NEITHER_RAIN').value;
    await deliver('msn-noodles');
    expect(await value()).toBe(0);
    weather('ACID_RAIN');
    await deliver('msn-noodles');
    expect(await value()).toBe(1);
  });
});

describe('daily jobs', () => {
  it('are the same three for everyone in the tier, also when two ask at once', async () => {
    const other = await newPlayer('other');
    const [mine, theirs] = await Promise.all([daily(), daily(other)]);
    expect(mine).toHaveLength(3);
    expect(theirs.map((m: any) => m.id)).toEqual(mine.map((m: any) => m.id));
    expect(row('SELECT COUNT(*) AS n FROM mission_definitions WHERE is_procedural = 1').n).toBe(3);
    expect(row("SELECT COUNT(*) AS n FROM mission_objectives WHERE mission_definition_id = 'job-x'").n).toBe(0);
    run(`UPDATE characters SET current_tier = 3 WHERE id = '${ghost.id}'`);
    expect((await daily()).every((m: any) => m.tier_minimum === 3)).toBe(true);
  });

  it('pay once a day, with the extra for undamaged cargo', async () => {
    const [job] = await daily();
    expect(job.extra).toBe('Medpatch');
    const owned = () => row(`SELECT COALESCE(SUM(quantity), 0) AS n FROM character_inventory WHERE character_id = '${ghost.id}' AND item_definition_id = 'item-medpatch'`).n;
    const before = owned();
    const paid = await deliver(job.id);
    expect(paid.data.rewards).toMatchObject({ perfect: true, extra: 'Medpatch' });
    expect(paid.data.rewards.credits).toBeGreaterThanOrEqual(job.effective_credits);
    expect(owned()).toBe(before + 1);
    expect(await daily()).toHaveLength(2);
    expect(await ghost.call('POST', `/missions/${job.id}/accept`)).toMatchObject({ status: 409, code: 'JOB_TAKEN' });
    const seen = (await ghost.call('GET', '/achievements')).data.achievements.find((a: any) => a.code === 'DAY_LABOUR');
    expect(seen.ready).toBe(true);
  });

  it('gives no extra when something broke', async () => {
    const [job] = await daily();
    const { data } = await ghost.call('POST', `/missions/${job.id}/accept`);
    run('UPDATE mission_checkpoints SET is_completed = 1; UPDATE character_missions SET cargo_current_condition = 90');
    const paid = await ghost.call('POST', `/missions/${data.instance.id}/complete`, { outcome: 'SUCCESS' });
    expect(paid.data.rewards.extra).toBeNull();
  });

  it('are gone the next day; only those somebody took are kept', async () => {
    const [first, second] = await daily();
    await deliver(first.id);
    run('PRAGMA foreign_keys = OFF');
    for (const id of [first.id, second.id]) {
      const old = id.replace(/\d{4}-\d\d-\d\d/, '2026-01-01');
      run(`UPDATE mission_definitions SET id = '${old}' WHERE id = '${id}';
           UPDATE mission_objectives SET mission_definition_id = '${old}' WHERE mission_definition_id = '${id}';
           UPDATE character_missions SET mission_definition_id = '${old}' WHERE mission_definition_id = '${id}'`);
    }
    run("DELETE FROM mission_objectives WHERE mission_definition_id LIKE 'job-%' AND mission_definition_id NOT LIKE 'job-2026-01-01%'; DELETE FROM mission_definitions WHERE is_procedural = 1 AND id NOT LIKE 'job-2026-01-01%'; PRAGMA foreign_keys = ON");
    const gone = second.id.replace(/\d{4}-\d\d-\d\d/, '2026-01-01');
    expect(await ghost.call('POST', `/missions/${gone}/accept`)).toMatchObject({ status: 409, code: 'JOB_GONE' });
    expect(await daily()).toHaveLength(3);
    expect(row("SELECT COUNT(*) AS n FROM mission_definitions WHERE id LIKE 'job-2026-01-01%'").n).toBe(1);
    expect(row(`SELECT COUNT(*) AS n FROM mission_objectives WHERE mission_definition_id = '${gone}'`).n).toBe(0);
  });

  it('cannot be taken from another tier', async () => {
    run(`UPDATE characters SET current_tier = 2 WHERE id = '${ghost.id}'`);
    const [job] = await daily();
    run(`UPDATE characters SET current_tier = 3 WHERE id = '${ghost.id}'`);
    expect((await ghost.call('POST', `/missions/${job.id}/accept`)).code).toBe('JOB_GONE');
  });
});

describe('settings', () => {
  it('need a login', async () => {
    for (const [method, path] of [
      ['GET', '/settings'], ['PATCH', '/settings'], ['PATCH', '/settings/account'], ['POST', '/settings/password'],
      ['POST', '/settings/sign-out-others'], ['GET', '/analytics'],
    ] as const) {
      expect((await client()(method, path, method === 'GET' ? undefined : {})).status, path).toBe(401);
    }
  });

  it('keep what you change and refuse the rest', async () => {
    expect((await ghost.call('GET', '/settings')).data).toMatchObject({ settings: null, account: { email: 'ghost@example.test' } });
    await ghost.call('PATCH', '/settings', { theme: 'worn-chrome' });
    expect((await ghost.call('PATCH', '/settings', { textSize: 'large' })).data.settings)
      .toEqual({ theme: 'worn-chrome', textSize: 'large' });
    expect((await ghost.call('PATCH', '/settings', { theme: 'pink' })).status).toBe(400);
    expect((await ghost.call('PATCH', '/settings', { credits: 5 })).status).toBe(400);
    const other = await newPlayer('other');
    expect((await other.call('GET', '/settings')).data.settings).toBeNull();
  });

  it('rename the account', async () => {
    expect((await ghost.call('PATCH', '/settings/account', { displayName: ' Marcus ' })).data.account.displayName).toBe('Marcus');
    expect((await ghost.call('PATCH', '/settings/account', { displayName: 'x' })).status).toBe(400);
    expect((await ghost.call('PATCH', '/settings/account', { displayName: null })).data.account.displayName).toBeNull();
  });

  const refresh = (refreshToken: string) => client()('POST', '/auth/refresh', { refreshToken });
  const login = (password: string) => client()('POST', '/auth/login', { email: 'ghost@example.test', password });

  it('change the password and sign out the other devices', async () => {
    const change = (current: string, next: string) => ghost.call('POST', '/settings/password', { current, next });
    expect((await change('wrong', 'another-Passw0rd')).code).toBe('WRONG_PASSWORD');
    expect((await change(PASSWORD, 'short')).status).toBe(400);
    expect((await change(PASSWORD, PASSWORD)).code).toBe('SAME_PASSWORD');
    expect((await refresh(ghost.tokens.refreshToken)).status).toBe(200);

    vi.useFakeTimers({ now: Date.now() + 2000, toFake: ['Date'] });
    try {
      const { data } = await change(PASSWORD, 'another-Passw0rd');
      expect((await refresh(ghost.tokens.refreshToken)).status).toBe(401);
      expect((await refresh(data.refreshToken)).status).toBe(200);
      expect((await client(data.accessToken)('GET', '/missions/available')).status).toBe(200); // same character
      expect((await login(PASSWORD)).status).toBe(401);
      expect((await login('another-Passw0rd')).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('sign out the other devices only', async () => {
    await ghost.call('PATCH', '/settings', { textSize: 'larger' });
    vi.useFakeTimers({ now: Date.now() + 2000, toFake: ['Date'] });
    try {
      const { data } = await ghost.call('POST', '/settings/sign-out-others');
      expect((await refresh(ghost.tokens.refreshToken)).status).toBe(401);
      expect((await refresh(data.refreshToken)).status).toBe(200);
      expect((await login(PASSWORD)).status).toBe(200);
      // The old token stops working at once, the new one keeps the settings
      expect((await ghost.call('GET', '/settings')).status).toBe(401);
      expect((await ghost.call('GET', '/missions/available')).status).toBe(401);
      expect((await client(data.accessToken)('GET', '/settings')).data.settings).toEqual({ textSize: 'larger' });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('records', () => {
  it('show your own days, money, jobs and weather', async () => {
    weather('RAIN');
    await deliver('msn-noodles');
    const failed = await ghost.call('POST', '/missions/msn-noodles/accept');
    await ghost.call('POST', `/missions/${failed.data.instance.id}/abandon`);
    const { data } = await ghost.call('GET', '/analytics?days=7');
    expect(data.days).toHaveLength(7);
    const today = data.days.at(-1);
    expect(today).toMatchObject({ day: new Date().toISOString().slice(0, 10), delivered: 1, failed: 1, spent: 0 });
    expect(today.income).toBeGreaterThan(0);
    expect(data.money).toEqual([{ type: 'DELIVERY_PAYMENT', income: today.income, spent: 0 }]);
    expect(data.jobs).toEqual([{ name: 'Noodles for the Night Shift', tries: 2, delivered: 1, pay: today.income }]);
    expect(data.weather).toEqual([{ code: 'RAIN', name: 'Rain', tries: 2, delivered: 1 }]);
    expect((await ghost.call('GET', '/analytics?days=999')).status).toBe(400);

    const other = await newPlayer('other');
    expect((await other.call('GET', '/analytics')).data).toMatchObject({ money: [], jobs: [], weather: [] });
  });

  it('about everybody are for operators', async () => {
    await deliver('msn-noodles');
    const stats = async (token: string) => {
      const response = await app.fetch(
        createTestRequest('GET', '/internal/admin/stats?days=7', { headers: { Authorization: `Bearer ${token}` } }), env
      );
      return { status: response.status, data: ((await response.json()) as any).data };
    };
    expect((await stats(ghost.tokens.accessToken)).status).toBe(401);
    run("UPDATE users SET role = 'ADMIN'");
    const { data } = await stats(ghost.tokens.accessToken);
    expect(data).toMatchObject({
      totals: { accounts: 1, characters: 1, missionsCompleted: 1 },
      players: { newAccounts: 1, couriersWorking: 1 },
      outcomes: [{ status: 'COMPLETED', runs: 1 }],
      missions: [{ name: 'Noodles for the Night Shift', runs: 1, delivered: 1 }],
      weather: [{ weather: 'CLEAR', runs: 1, delivered: 1 }],
    });
    expect(data.money[0]).toMatchObject({ type: 'DELIVERY_PAYMENT', entries: 1 });
  });
});
