/**
 * The balance report, and what was closed or guarded along with it, on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSkillCheckData } from '../../src/db';
import { checkBonus, expectJob, expectTier, typicalCourier, type TierPoints } from '../../src/game/balance';
import { DRONES, ERRANDS, flyErrand, REPAIR_SHARE, type DroneModel } from '../../src/game/drones';
import { WEATHER } from '../../src/game/weather';
import app from '../../src/index';
import { simulate } from '../../scripts/fight-bot';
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
    const text = await response.text();
    const json = text.startsWith('{') ? JSON.parse(text) : {};
    return { status: response.status, data: json.data, code: json.errors?.[0]?.code, message: json.errors?.[0]?.message };
  };
}

async function newPlayer(handle: string): Promise<Player> {
  const user = await client()('POST', '/auth/register', { email: `${handle}@example.test`, password: 'a-long-Passw0rd!' });
  const { data } = await client(user.data.accessToken)('POST', '/characters', {
    legalName: 'Marcus Chen', handle, sex: 'MALE', age: 27,
    attributes: { PWR: 4, END: 6, AGI: 7, VEL: 8, INT: 4, PRC: 6, RSN: 5, PRE: 5, EMP: 4 },
  });
  const selected = await client(user.data.accessToken)('POST', `/characters/${data.character.id}/select`);
  return { id: data.character.id, call: client(selected.data.accessToken) };
}

const row = (sql: string) => db.raw.prepare(sql).get() as any;
const run = (sql: string) => db.raw.exec(sql);
const credits = () => row(`SELECT primary_currency_balance b FROM character_finances WHERE character_id = '${ghost.id}'`).b;
const setCredits = (n: number) => run(`UPDATE character_finances SET primary_currency_balance = ${n}`);
const luck = (good: boolean) => vi.spyOn(Math, 'random').mockReturnValue(good ? 0.99 : 0);
const points = () =>
  db.raw.prepare('SELECT tier_number AS tier, skill_points_granted AS skill, attribute_points_granted AS attribute FROM tier_definitions')
    .all() as unknown as TierPoints[];

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db };
  ghost = await newPlayer('ghost');
});
afterEach(() => vi.restoreAllMocks());

describe('what the numbers should do', () => {
  it('uses the same courier as the game', async () => {
    const courier = typicalCourier(1, points());
    for (const skill of ['DRIVING', 'OBSERVATION', 'STREETWISE', 'STEALTH', 'HACKING'] as const) {
      expect(checkBonus(courier, skill), skill).toBe((await getSkillCheckData(db as any, ghost.id, skill))!.totalBonus);
    }
  });

  it('agrees with playing it', () => {
    const courier = typicalCourier(4, points());
    const steps = (['DRIVING', 'STEALTH'] as const).map((skill) => ({ type: 'SKILL_CHECK' as const, conditions: { skill, difficulty: 8 } }));
    const expected = expectJob(courier, { pay: 1000, steps });
    const weathers = Object.values(WEATHER).flatMap((w) => Array(w.weight).fill(w));
    const die = () => 1 + Math.floor(Math.random() * 6);
    let pay = 0;
    const games = 60_000;
    for (let i = 0; i < games; i++) {
      const weather = weathers[i % weathers.length];
      let cargo = 100;
      for (const { conditions: { skill, difficulty } } of steps) {
        for (;;) {
          const roll = die() + die();
          if (roll === 12 || roll + checkBonus(courier, skill) >= difficulty + (weather.checks[skill] ?? 0)) break;
          cargo = Math.max(0, cargo - 10 - weather.cargoDamage);
        }
      }
      pay += 1000 * 1.1 * (1 + weather.pay) * (1 - Math.min(0.5, (100 - cargo) / 100));
    }
    expect(Math.abs(pay / games / expected.pay - 1)).toBeLessThan(0.02);
  });

  it('asks about the same of a courier at every tier', () => {
    for (let tier = 1; tier <= 10; tier++) {
      const { pass } = expectTier(tier, points());
      expect(pass, `tier ${tier}`).toBeGreaterThan(0.58);
      expect(pass, `tier ${tier}`).toBeLessThan(0.8);
    }
  });

  it('makes the first fights easy and the harder ones not', () => {
    const won = (id: string, tier: number) => {
      const { enemies } = row(`SELECT enemy_spawn_groups AS enemies FROM combat_encounters WHERE id = '${id}'`);
      return simulate(typicalCourier(tier, points()), JSON.parse(enemies), 200).filter((f) => f.outcome === 'VICTORY').length / 200;
    };
    expect(won('enc-toll', 1)).toBeGreaterThan(0.9);
    expect(won('enc-repo', 3)).toBeLessThan(0.85); // untrained, and never heals
    expect(won('enc-repo', 3)).toBeGreaterThan(0.4);
  });

  it('has every errand earn more than it costs in repairs', () => {
    for (const errand of Object.values(ERRANDS)) {
      for (const code of errand.models) {
        const model: DroneModel = DRONES[code];
        const net = (roll: number) => {
          const { credits: paid, damage } = flyErrand(errand, model, 0, 0, () => roll);
          return paid - (damage * model.price * REPAIR_SHARE) / 100;
        };
        // Trouble does 25 to 45 damage: 35 on average
        const worst = errand.credits / 2 - ((model.sturdy ? 17.5 : 35) * model.price * REPAIR_SHARE) / 100;
        expect((errand.risk * worst + (100 - errand.risk) * net(0.99)) / 100, `${code} on ${errand.name}`).toBeGreaterThan(3);
      }
    }
  });

  it('pays more at every tier, with a fair chance at every check', () => {
    const tiers = Array.from({ length: 10 }, (_, i) => expectTier(i + 1, points()));
    tiers.slice(1).forEach((t, i) => expect(t.payPerJob, `tier ${t.tier}`).toBeGreaterThan(tiers[i]!.payPerJob));
    for (const t of tiers) expect(t.pass, `tier ${t.tier}`).toBeGreaterThan(0.4);
    expect(tiers.at(-1)!.jobsToNext).toBeNull();
  });
});

describe('the balance report', () => {
  it('is for operators, who find it in their settings', async () => {
    expect((await client()('GET', '/balance')).status).toBe(401);
    expect((await ghost.call('GET', '/balance')).status).toBe(401);
    expect((await ghost.call('GET', '/settings')).data.account.isOperator).toBe(false);
    run("UPDATE users SET role = 'ADMIN'");
    expect((await ghost.call('GET', '/settings')).data.account.isOperator).toBe(true);
    const { data } = await ghost.call('GET', '/balance');
    expect(row('SELECT action, path, auth_method FROM admin_audit_log')).toEqual({ action: 'READ', path: '/api/balance', auth_method: 'jwt' });
    expect(data).toMatchObject({ checks: { byTier: [], bySkill: [] }, missions: [], fights: [], errands: [], loans: [], contracts: [] });
    expect(data.tiers).toHaveLength(10);
    expect(data.tiers[0]).toMatchObject({ jobs: null, reached: null, wealth: null });
    expect((await ghost.call('GET', '/balance?days=0')).status).toBe(400);
  });

  it('puts what happened next to what should', async () => {
    run("UPDATE users SET role = 'ADMIN'");
    const { missions } = (await ghost.call('GET', '/missions/available')).data;
    const job = missions.find((m: any) => m.daily);
    const { data: accepted } = await ghost.call('POST', `/missions/${job.id}/accept`);
    const runId = accepted.instance.id;
    const action = (actionType: string, step: any) =>
      ghost.call('POST', `/missions/${runId}/action`, { actionType, targetId: step.target, parameters: step });
    // Not a step yet: this one is for fun and does not count
    await action('SKILL_CHECK', { skill: 'HACKING', difficulty: 2 });
    for (const { checkpoint_type: type, checkpoint_data: step } of accepted.checkpoints) {
      if (type === 'SKILL_CHECK') {
        luck(false);
        await action(type, step);
      }
      luck(true);
      if (type === 'COMBAT') run("UPDATE mission_checkpoints SET is_completed = 1 WHERE checkpoint_type = 'COMBAT'");
      else await action(type === 'REACH_LOCATION' ? 'MOVE' : type, step);
    }
    expect((await ghost.call('POST', `/missions/${runId}/complete`, { outcome: 'SUCCESS' })).status).toBe(200);
    const pay = row('SELECT final_pay p FROM character_missions').p;

    const { data: { fight } } = await ghost.call('POST', '/combat/fights', { encounterId: 'enc-toll' });
    run('UPDATE combat_instances SET enemy_participants = json_set(enemy_participants, \'$[0].hp\', 1, \'$[1].hp\', 1)');
    for (let state = fight, i = 0; i < 30 && !state.outcome; i++) {
      const shot = state.attacks[0];
      const answer = await ghost.call('POST', `/combat/fights/${fight.id}/turn`,
        shot ? { type: 'ATTACK', targetId: shot.targetId, weapon: shot.weapon } : { type: 'END' });
      expect(answer.status, answer.message).toBe(200);
      state = answer.data.fight;
    }

    const { data } = await ghost.call('GET', '/balance');
    expect(data.checks.byTier).toEqual([{ tier: 1, tries: 2, passed: 0.5, expected: expect.any(Number) }]);
    expect(data.checks.byTier[0].expected).toBeGreaterThan(0.3);
    expect(data.checks.bySkill).toMatchObject([{ tries: 2, passed: 0.5 }]);
    expect(data.tiers[0].jobs).toEqual({ runs: 1, delivered: 1, pay, cargo: 90, perfect: 0 });
    expect(data.tiers[0].reached).toMatchObject({ couriers: 1, runs: 0 });
    expect(data.tiers[0].wealth ?? data.tiers[1].wealth).toMatchObject({ couriers: 1 });
    expect(data.fights).toMatchObject([{ name: 'The Toll Booth', tier: 1, fights: 1, won: 1, lost: 0, fled: 0 }]);
    expect(data.money.find((m: any) => m.type === 'DELIVERY_PAYMENT').income).toBe(pay);
  });

  it('counts errands after repairs, loans and contracts', async () => {
    run("UPDATE users SET role = 'ADMIN'");
    run(`INSERT INTO courier_drones (id, character_id, model, name, bought_at) VALUES ('d', '${ghost.id}', 'MAGPIE', 'Magpie', '2026-01-01');
      INSERT INTO courier_errands (id, character_id, drone_id, errand, day, left_at, back_at, credits, damage, status) VALUES
        ('e1', '${ghost.id}', 'd', 'CORNER', date('now'), datetime('now'), datetime('now'), 80, 3, 'DONE'),
        ('e2', '${ghost.id}', 'd', 'CORNER', date('now', '-1 day'), datetime('now', '-1 day'), datetime('now'), 40, 37, 'DONE');
      INSERT INTO courier_loans (id, character_id, lender, borrowed, fee, taken_on, due_on, closed_on, was_late) VALUES
        ('l1', '${ghost.id}', 'TIGERS', 100, 25, date('now', '-9 days'), date('now', '-5 days'), date('now', '-1 day'), 1);
      INSERT INTO courier_contracts (id, character_id, contract, signed_at, ends_at, status) VALUES
        ('c1', '${ghost.id}', 'OPEN_ROAD', datetime('now', '-2 days'), datetime('now'), 'EXPIRED')`);
    const { data } = await ghost.call('GET', '/balance?days=30');
    // 60 on average, less 20% wear of a 600 credit drone at a quarter of the price
    expect(data.errands).toEqual([{ name: 'Watch a corner', drone: 'Magpie', trips: 2, trouble: 1, profit: 30 }]);
    expect(data.loans).toEqual([{ name: 'Stripes Credit', taken: 1, borrowed: 100, onTime: 0, late: 1 }]);
    expect(data.contracts).toEqual([{ name: 'Open Road', signed: 1, done: 0, broken: 0, expired: 1 }]);
  });
});

describe('closed doors', () => {
  it('nobody changes their own body or mind, makes memories to sell, or prints crew money', async () => {
    const before = row(`SELECT current_humanity h, current_health p FROM characters WHERE id = '${ghost.id}'`);
    for (const [method, path] of [
      ['POST', '/status/character/humanity/adjust'], ['POST', '/status/character/humanity/therapy'],
      ['POST', '/status/character/conditions/apply'], ['POST', '/status/character/conditions/x/tick'],
      ['POST', '/status/character/cyberpsychosis/resolve'], ['POST', '/status/character/addictions/x/use'],
      ['POST', `/characters/${ghost.id}/memories`], ['PATCH', `/characters/${ghost.id}/memories/x`],
      ['POST', `/characters/${ghost.id}/memories/x/sell`],
      ['POST', '/social/crews/x/bank/deposit'], ['POST', '/social/crews/x/bank/withdraw'],
      ['POST', '/saves'], ['GET', '/saves'], ['POST', '/crafting/craft/x'],
    ] as const) {
      expect((await ghost.call(method, path, method === 'GET' ? undefined : { amount: 5, title: 'x' })).status, path).toBe(404);
    }
    expect(row(`SELECT current_humanity h, current_health p FROM characters WHERE id = '${ghost.id}'`)).toEqual(before);
    expect((await ghost.call('GET', '/status/character/humanity')).status).toBe(200);
  });
});

describe('vehicles', () => {
  const buy = () => {
    const { id } = row('SELECT id FROM vehicle_definitions WHERE base_price BETWEEN 100 AND 20000 AND COALESCE(required_tier, 1) <= 1 ORDER BY base_price LIMIT 1');
    return ghost.call('POST', '/vehicles/purchase', { vehicleId: id, vehicleDefinitionId: id });
  };

  it('are paid once, sold once, and never on credit', async () => {
    setCredits(100_000);
    const { status, data } = await buy();
    expect(status, JSON.stringify(data)).toBe(201);
    const { id, price } = row(`SELECT v.id, d.base_price price FROM character_vehicles v JOIN vehicle_definitions d ON d.id = v.vehicle_definition_id
      WHERE v.ownership_type = 'PURCHASED'`);
    expect(credits()).toBe(100_000 - price);
    expect(row("SELECT amount, is_income, balance_after FROM financial_transactions WHERE transaction_type = 'PURCHASE'"))
      .toEqual({ amount: price, is_income: 0, balance_after: 100_000 - price });

    expect((await ghost.call('POST', `/vehicles/${row('SELECT id FROM character_vehicles WHERE corporate_issued = 1').id}/sell`)).code).toBe('NOT_YOURS');
    const sales = await Promise.all([1, 2].map(() => ghost.call('POST', `/vehicles/${id}/sell`)));
    expect(sales.filter((s) => s.status === 200)).toHaveLength(1);
    expect(row("SELECT COUNT(*) n, amount a FROM financial_transactions WHERE transaction_type = 'SALE'")).toEqual({ n: 1, a: Math.floor(price / 2) });

    setCredits(price);
    const both = await Promise.all([buy(), buy()]);
    expect(both.filter((b) => b.status === 201)).toHaveLength(1);
    expect(credits()).toBe(0);
  });
});

describe('the same mission again on one day', () => {
  const NOODLES = 'msn-noodles';
  const offer = async () => (await ghost.call('GET', '/missions/available')).data.missions.find((m: any) => m.id === NOODLES);
  async function deliver() {
    const { data } = await ghost.call('POST', `/missions/${NOODLES}/accept`);
    run('UPDATE mission_checkpoints SET is_completed = 1');
    return (await ghost.call('POST', `/missions/${data.instance.id}/complete`, { outcome: 'SUCCESS' })).data.rewards;
  }

  it('pays less each time, says so before, and is back to normal the next day', async () => {
    const full = await offer();
    expect(full.repeat_pay).toBe(1);
    const paid = [];
    for (const share of [1, 0.5, 0.25, 0.1, 0.1]) {
      expect(await offer()).toMatchObject({ repeat_pay: share, effective_xp: Math.round(full.base_xp * share) });
      const rewards = await deliver();
      expect(rewards.repeatPay).toBe(share);
      paid.push([rewards.credits, rewards.xp, rewards.reputation.map((r: any) => r.change).join()]);
    }
    expect(paid.slice(0, 4)).toEqual([[66, 25, '7,-2'], [33, 12, '4,-1'], [16, 6, '2,-1'], [6, 2, '1']]);
    // Another mission is not affected
    const other = (await ghost.call('GET', '/missions/available')).data.missions.find((m: any) => m.id === 'msn-clinic');
    expect(other.repeat_pay).toBe(1);

    run("UPDATE character_missions SET completed_at = '2020-01-01T10:00:00.000Z'");
    expect((await offer()).repeat_pay).toBe(1);
  });

  it('does not count runs that were given up', async () => {
    const { data } = await ghost.call('POST', `/missions/${NOODLES}/accept`);
    await ghost.call('POST', `/missions/${data.instance.id}/abandon`);
    expect((await offer()).repeat_pay).toBe(1);
  });
});
