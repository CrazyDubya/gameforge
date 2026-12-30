/**
 * Contracts and loans on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const set = (sql: string) => run(`UPDATE characters SET ${sql} WHERE id = '${ghost.id}'`);
const credits = () => row(`SELECT primary_currency_balance AS n FROM character_finances WHERE character_id = '${ghost.id}'`).n;
const setCredits = (n: number) =>
  run(`UPDATE character_finances SET primary_currency_balance = ${n} WHERE character_id = '${ghost.id}'`);
const standing = (faction: string) =>
  row(`SELECT current_value AS n FROM character_reputations WHERE character_id = '${ghost.id}' AND faction_id = '${faction}'`)?.n ?? 0;
const setStanding = (faction: string, n: number) =>
  run(`INSERT INTO character_reputations (id, character_id, faction_id, current_value) VALUES ('r-${faction}', '${ghost.id}', '${faction}', ${n})
       ON CONFLICT DO UPDATE SET current_value = excluded.current_value`);
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const roll = (success: boolean) => vi.spyOn(Math, 'random').mockReturnValue(success ? 0.99 : 0);

/** A real delivery through the API, with its steps ticked off. */
async function deliver(mission: string, cargo = 100) {
  const accepted = await ghost.call('POST', `/missions/${mission}/accept`);
  expect(accepted.status, accepted.message).toBeLessThan(300);
  run('UPDATE mission_checkpoints SET is_completed = 1');
  run(`UPDATE character_missions SET cargo_current_condition = ${cargo} WHERE status = 'IN_PROGRESS'`);
  const { id } = row("SELECT id FROM character_missions WHERE status = 'IN_PROGRESS'");
  const done = await ghost.call('POST', `/missions/${id}/complete`, { outcome: 'SUCCESS' });
  expect(done.status, done.message).toBe(200);
  await new Promise((r) => setTimeout(r, 2)); // completed_at has milliseconds
  return done.data;
}

const contract = (result: any, code: string) =>
  (result.data.overview ?? result.data).contracts.find((c: any) => c.code === code);
const lender = (result: any, code: string) =>
  (result.data.overview ?? result.data).lenders.find((l: any) => l.code === code);
const sign = (code: string) => ghost.call('POST', `/contracts/${code}/sign`);
const borrow = (code: string, amount: number) => ghost.call('POST', '/contracts/loans', { lender: code, amount });
const loans = async () => (await ghost.call('GET', '/contracts')).data.loans;
const dueIn = (days: number) => run(`UPDATE courier_loans SET taken_on = '${day(days - 4)}', due_on = '${day(days)}' WHERE closed_on IS NULL`);

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db };
  ghost = await newPlayer('ghost');
});
afterEach(() => vi.restoreAllMocks());

it('needs a login, and only touches your own character', async () => {
  for (const [method, path] of [
    ['GET', '/contracts'], ['POST', '/contracts/OPEN_ROAD/sign'], ['POST', '/contracts/OPEN_ROAD/quit'],
    ['POST', '/contracts/loans'], ['POST', '/contracts/loans/x/pay'], ['POST', '/contracts/loans/x/ask'], ['POST', '/contracts/loans/x/face'],
  ] as const) {
    expect((await client()(method, path, method === 'POST' ? {} : undefined)).status, path).toBe(401);
  }
  await borrow('TIGERS', 100);
  const [{ id }] = await loans();
  const other = await newPlayer('other');
  expect((await other.call('POST', `/contracts/loans/${id}/pay`, { amount: 10 })).status).toBe(404);
  expect((await other.call('POST', `/contracts/loans/${id}/ask`)).status).toBe(404);
});

describe('contracts', () => {
  it('says why a contract is out of reach', async () => {
    const list = await ghost.call('GET', '/contracts');
    expect(contract(list, 'NIGHT_SHIFT')).toMatchObject({ problem: null, active: null, issuer: { name: "Courier's Union" } });
    expect(contract(list, 'PICKET_LINE').problem).toBe('Needs Tier 2');
    set('current_tier = 2');
    expect(contract(await ghost.call('GET', '/contracts'), 'PICKET_LINE').problem).toContain('Needs 20 standing');
    expect(await sign('PICKET_LINE')).toMatchObject({ status: 400, code: 'NOT_ALLOWED' });
    for (const code of ['NOPE', 'toString']) {
      expect((await sign(code)).status, code).toBe(404);
      expect((await borrow(code, 100)).status, code).toBe(404);
    }
  });

  it('counts real deliveries and pays once', async () => {
    const signed = await sign('NIGHT_SHIFT');
    expect(contract(signed, 'NIGHT_SHIFT').active).toMatchObject({ value: 0 });
    expect(await sign('NIGHT_SHIFT')).toMatchObject({ status: 409, code: 'ALREADY_SIGNED' });

    const board = (await ghost.call('GET', '/missions/available')).data.missions;
    const noodles = board.find((m: any) => m.id === 'msn-noodles');
    expect(noodles).toMatchObject({ standing_bonus: 0.05, contract_note: { good: true, text: 'Counts for “Night Shift” (0/4).' } });
    expect(board.find((m: any) => m.id === 'msn-clinic').contract_note).toBeNull();

    await deliver('msn-noodles');
    await deliver('msn-clinic');
    await deliver('msn-noodles');
    expect(contract(await ghost.call('GET', '/contracts'), 'NIGHT_SHIFT').active.value).toBe(2);
    await deliver('msn-underpass');
    const before = { credits: credits(), xp: row('SELECT lifetime_xp AS n FROM characters').n };
    const last = await deliver('msn-noodles');
    expect(last.deals).toEqual([{ good: true, text: 'Contract “Night Shift” fulfilled: +¥150, +40 XP.' }]);
    expect(credits()).toBe(before.credits + last.rewards.credits + 150);
    expect(row('SELECT lifetime_xp AS n FROM characters').n).toBe(before.xp + last.rewards.xp + 40);
    expect(standing('fact-union')).toBe(7 + 4 + 2 + 7 + 5); // noodles three times on one day, the underpass, the contract

    const after = await ghost.call('GET', '/contracts');
    expect(credits()).toBe(after.data.credits);
    expect(contract(after, 'NIGHT_SHIFT')).toMatchObject({ active: null, problem: expect.stringContaining('tomorrow') });
    expect(after.data.pastContracts).toMatchObject([{ name: 'Night Shift', status: 'DONE', credits: 150 }]);
    const { data } = await ghost.call('GET', '/achievements');
    expect(data.achievements.find((a: any) => a.code === 'SIGNED').ready).toBe(true);
  });

  it('pays once when the page is opened twice at the same moment', async () => {
    await sign('NIGHT_SHIFT');
    run("UPDATE courier_contracts SET signed_at = '2026-01-01T00:00:00.000Z', ends_at = '2026-01-04T00:00:00.000Z'");
    setCredits(500);
    await Promise.all([1, 2, 3].map(() => ghost.call('GET', '/contracts')));
    expect(credits()).toBe(440);
    expect(standing('fact-union')).toBe(-5);
    expect(row('SELECT status, credits FROM courier_contracts')).toEqual({ status: 'EXPIRED', credits: -60 });
  });

  it('breaks when you work for a rival, after a warning', async () => {
    set('current_tier = 2');
    setCredits(50);
    await sign('PREFERRED_COURIER');
    expect(await sign('NIGHT_SHIFT')).toMatchObject({ code: 'NOT_ALLOWED', message: 'Does not go together with “Preferred Courier”' });
    const board = (await ghost.call('GET', '/missions/available')).data.missions;
    expect(board.find((m: any) => m.id === 'msn-noodles').contract_note)
      .toEqual({ good: false, text: 'Breaks your contract “Preferred Courier”.' });
    const done = await deliver('msn-noodles');
    expect(done.deals[0]).toMatchObject({ good: false, text: expect.stringContaining('broken') });
    expect(credits()).toBe(0); // 200 is more than they had
    expect(standing('fact-omni')).toBe(-12);
  });

  it('can be quit for the whole penalty', async () => {
    await sign('GLASS_HANDS');
    setCredits(99);
    expect(await ghost.call('POST', '/contracts/GLASS_HANDS/quit')).toMatchObject({ code: 'INSUFFICIENT_FUNDS' });
    setCredits(100);
    const all = await Promise.all([1, 2].map(() => ghost.call('POST', '/contracts/GLASS_HANDS/quit')));
    expect(all.filter((r) => r.status === 200)).toHaveLength(1);
    expect(credits()).toBe(0);
    expect(standing('fact-trauma')).toBe(-6);
  });

  it('allows two at a time', async () => {
    await sign('NIGHT_SHIFT');
    await sign('OPEN_ROAD');
    expect(await sign('GLASS_HANDS')).toMatchObject({ message: 'You can run 2 contracts at a time' });
  });
});

describe('loans', () => {
  it('lends within the limit, once, and it is not income', async () => {
    const list = await ghost.call('GET', '/contracts');
    expect(lender(list, 'TIGERS')).toMatchObject({ limit: 500, problem: null });
    expect(lender(list, 'UNION').problem).toContain('Needs 20 standing');
    expect(lender(list, 'NAKAMURA').problem).toBe('Needs Tier 4');
    expect(await borrow('TIGERS', 501)).toMatchObject({ code: 'BAD_AMOUNT' });
    expect(await borrow('TIGERS', 49)).toMatchObject({ code: 'BAD_AMOUNT' });
    expect((await borrow('TIGERS', 100.5)).status).toBe(400);

    const [money, earned] = [credits(), row('SELECT total_earned_career AS n FROM character_finances').n];
    const all = await Promise.all([1, 2, 3].map(() => borrow('TIGERS', 200)));
    expect(all.filter((r) => r.status === 200)).toHaveLength(1);
    expect(credits()).toBe(money + 200);
    expect(row('SELECT total_earned_career AS n FROM character_finances').n).toBe(earned);
    expect(await loans()).toMatchObject([{ borrowed: 200, fee: 50, owed: 250, daysLeft: 4, late: false, dueOn: day(4) }]);
  });

  it('is paid back in parts, and a good name raises the limit', async () => {
    await borrow('TIGERS', 200);
    dueIn(2);
    setCredits(300);
    const [{ id }] = await loans();
    const pay = (amount: number) => ghost.call('POST', `/contracts/loans/${id}/pay`, { amount });
    expect((await pay(100)).data.note.text).toBe('Paid ¥100. ¥150 to go.');
    expect(await pay(-5)).toMatchObject({ status: 400 });
    const all = await Promise.all([1, 2].map(() => pay(9999)));
    expect(all.filter((r) => r.status === 200)).toHaveLength(1);
    expect(credits()).toBe(50);
    expect(await loans()).toEqual([]);
    expect(standing('fact-tigers')).toBe(2);
    const after = await ghost.call('GET', '/contracts');
    expect(after.data.trust).toBe(0.6);
    expect(lender(after, 'TIGERS').limit).toBe(600);
    expect((await ghost.call('GET', '/achievements')).data.achievements.find((a: any) => a.code === 'PAID_BACK').ready).toBe(true);
  });

  it('earns no name for money that was never at risk', async () => {
    setCredits(1000);
    await borrow('TIGERS', 100);
    const [{ id }] = await loans();
    await ghost.call('POST', `/contracts/loans/${id}/pay`, { amount: 125 });
    expect((await ghost.call('GET', '/contracts')).data.trust).toBe(0.5);
    expect(standing('fact-tigers')).toBe(0);
  });

  it('takes a cut of the pay while late, and closes the other lenders', async () => {
    await borrow('TIGERS', 100);
    dueIn(-2);
    const list = await ghost.call('GET', '/contracts');
    expect(list.data.loans[0]).toMatchObject({ late: true, lateCharge: 20, owed: 145, collectors: 'Tiger collectors', askChance: null });
    expect(lender(list, 'TIGERS').problem).toContain('late');
    setCredits(0);
    const done = await deliver('msn-clinic');
    const cut = Math.floor(done.rewards.credits * 0.4);
    expect(done.deals).toEqual([{ good: false, text: `Stripes Credit took ¥${cut}. You still owe ¥${145 - cut}.` }]);
    expect(credits()).toBe(done.rewards.credits - cut);
    setCredits(500);
    await ghost.call('POST', `/contracts/loans/${list.data.loans[0].id}/pay`, { amount: 500 });
    expect(standing('fact-tigers')).toBe(-5);
    expect((await ghost.call('GET', '/contracts')).data.trust).toBe(0.35);
  });

  it.each([[true, 5], [false, 2]])('can be asked for more time once (it works: %s)', async (success, daysLeft) => {
    await borrow('TIGERS', 100);
    dueIn(2);
    const [{ id, askChance }] = await loans();
    expect(askChance).toBeGreaterThan(20); // Worth asking, even for a new courier
    roll(success);
    const asked = await ghost.call('POST', `/contracts/loans/${id}/ask`);
    expect(asked.data.note.good).toBe(success);
    expect(asked.data.overview.loans[0]).toMatchObject({ daysLeft, askChance: null });
    expect(await ghost.call('POST', `/contracts/loans/${id}/ask`)).toMatchObject({ code: 'ALREADY_ASKED' });
  });

  it('lets you fight the collectors once', async () => {
    await borrow('TIGERS', 100);
    const [{ id }] = await loans();
    const face = () => ghost.call('POST', `/contracts/loans/${id}/face`);
    expect(await face()).toMatchObject({ code: 'NOBODY_WAITS' });
    dueIn(-3);
    expect((await face()).data).toMatchObject({ name: 'Past Due', stakes: { xp: 25, credits: 0 } });
    expect(await face()).toMatchObject({ status: 409, code: 'IN_COMBAT' });
    run(`UPDATE combat_instances SET ended_at = '${new Date().toISOString()}', outcome = 'VICTORY', status = 'VICTORY'`);
    expect((await loans())[0]).toMatchObject({ late: false, owed: 125, daysLeft: 2, collectors: null });
    expect(await face()).toMatchObject({ code: 'NOBODY_WAITS' });
    // Not a street fight anyone can pick
    expect((await ghost.call('GET', '/combat/fights')).data.encounters.map((e: any) => e.id)).not.toContain('enc-debt');
  });

  it('gives Jin something to say about corporate money', async () => {
    set('current_tier = 2');
    await borrow('OMNI', 100);
    expect(row("SELECT COUNT(*) AS n FROM character_flags WHERE flag = 'CORPO_LOAN'").n).toBe(1);
  });
});
