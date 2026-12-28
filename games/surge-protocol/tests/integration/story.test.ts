/**
 * People, conversations and stories on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../src/index';
import { getSkillCheckData } from '../../src/db';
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
const me = (columns: string) => row(`SELECT ${columns} FROM characters WHERE id = '${ghost.id}'`);
const set = (sql: string) => db.raw.exec(`UPDATE characters SET ${sql} WHERE id = '${ghost.id}'`);
const credits = () =>
  row(`SELECT primary_currency_balance AS n FROM character_finances WHERE character_id = '${ghost.id}'`).n;
const setCredits = (n: number) =>
  db.raw.exec(`UPDATE character_finances SET primary_currency_balance = ${n} WHERE character_id = '${ghost.id}'`);
const deliver = (n = 1) => set(`total_deliveries = total_deliveries + ${n}, perfect_deliveries = perfect_deliveries + ${n}`);
const flag = (...flags: string[]) => {
  const insert = db.raw.prepare('INSERT OR IGNORE INTO character_flags (character_id, flag) VALUES (?, ?)');
  flags.forEach((f) => insert.run(ghost.id, f));
};
const know = (person: string, standing: number) =>
  db.raw
    .prepare(
      `INSERT INTO character_people (character_id, person, standing, last_talked_on) VALUES (?, ?, ?, date('now'))
       ON CONFLICT DO UPDATE SET standing = excluded.standing, last_talked_on = excluded.last_talked_on`
    )
    .run(ghost.id, person, standing);
const story = (code: string, status: string) =>
  db.raw
    .prepare('INSERT INTO character_stories (character_id, story, status, start_deliveries, start_perfect) VALUES (?, ?, ?, 0, 0)')
    .run(ghost.id, code, status);

const talk = (person: string) => ghost.call('POST', `/story/${person}/talk`);
/** Choose the option that starts with this text. */
async function say(person: string, from: any, text: string) {
  const option = from.data.conversation.options.find((o: any) => o.text.startsWith(text));
  expect(option, `${text} in ${JSON.stringify(from.data.conversation.options.map((o: any) => o.text))}`).toBeTruthy();
  return ghost.call('POST', `/story/${person}/say`, { turn: from.data.conversation.turn, option: option.id });
}
const person = (result: any, code: string) => (result.data.overview ?? result.data).people.find((p: any) => p.code === code);
const roll = (success: boolean) => vi.spyOn(Math, 'random').mockReturnValue(success ? 0.99 : 0);

/** Meet Chen and finish the first run, which introduces the others. */
async function firstRun() {
  const work = await say('CHEN', await talk('CHEN'), 'I just need work');
  deliver();
  await talk('CHEN');
  return work;
}

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db, UNFINISHED_API: undefined };
  ghost = await newPlayer('ghost');
});
afterEach(() => vi.restoreAllMocks());

describe('people', () => {
  it('needs a login', async () => {
    expect((await client()('GET', '/story')).status).toBe(401);
    expect((await client()('POST', '/story/CHEN/talk')).status).toBe(401);
    expect((await client()('POST', '/story/CHEN/say', { turn: 0, option: 0 })).status).toBe(401);
  });

  it('starts with Chen, who has news, and two people you do not know', async () => {
    const list = await ghost.call('GET', '/story');
    expect(person(list, 'CHEN')).toMatchObject({ standing: 0, stage: 'Stranger', news: true, talking: false });
    expect(person(list, 'JIN')).toMatchObject({ name: 'Jin Park', hint: expect.stringContaining('Chen') });
    expect(person(list, 'JIN')).not.toHaveProperty('standing');
    expect(list.data.stories).toEqual([]);
    expect(await talk('JIN')).toMatchObject({ status: 400, code: 'NOT_MET' });
    expect(await talk('NOBODY')).toMatchObject({ status: 404 });
  });
});

describe('a conversation', () => {
  it('goes from lines to options to an end, and starts a story', async () => {
    const start = await talk('chen'.toUpperCase());
    expect(start.data.conversation.lines[0]).toContain('You got the look');
    expect(start.data.events).toEqual([{ type: 'STANDING', person: 'Dispatcher Chen', change: 2 }]);

    const end = await say('CHEN', start, 'I just need work');
    expect(end.data.conversation.options).toEqual([]);
    expect(end.data.events).toContainEqual({ type: 'STORY_STARTED', name: 'First Run' });
    expect(end.data.overview.stories).toMatchObject([
      { code: 'FIRST_RUN', status: 'active', steps: [{ value: 0, target: 1 }, { value: 0, target: 1 }] },
    ]);
    expect(person(end, 'CHEN')).toMatchObject({ standing: 4, talking: false });
  });

  it('can be left open and picked up again', async () => {
    const start = await talk('CHEN');
    const again = await talk('CHEN');
    expect(again.data.conversation).toEqual(start.data.conversation);
    expect(again.data.events).toEqual([]);
    expect(person(await ghost.call('GET', '/story'), 'CHEN').talking).toBe(true);
  });

  it('answers a line once, however often it is clicked', async () => {
    const start = await talk('CHEN');
    const { turn, options } = start.data.conversation;
    const body = { turn, option: options[0].id };
    const all = await Promise.all([1, 2, 3].map(() => ghost.call('POST', '/story/CHEN/say', body)));
    expect(all.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(row('SELECT standing FROM character_people').standing).toBe(4);
  });

  it('does not take an option that is not on offer', async () => {
    const { data } = await talk('CHEN');
    const bad = await ghost.call('POST', '/story/CHEN/say', { turn: data.conversation.turn, option: 40 });
    expect(bad).toMatchObject({ status: 400, code: 'NOT_AN_OPTION' });
    await firstRunFlagsOnly();
    know('CHEN', 0);
    db.raw.exec("UPDATE character_people SET node = 'hub'");
    const hub = await talk('CHEN');
    const texts = hub.data.conversation.options.map((o: any) => o.text);
    expect(texts).not.toContain('Who is Ming?');
    const hidden = await ghost.call('POST', '/story/CHEN/say', { turn: hub.data.conversation.turn, option: 5 });
    expect(hidden).toMatchObject({ code: 'NOT_AN_OPTION' });
  });

  it('gives standing for a line once, and for talking once a day', async () => {
    const start = await talk('CHEN');
    const back = await say('CHEN', start, "I'm not desperate");
    const second = await say('CHEN', back, 'I just need work'); // +2
    expect(person(second, 'CHEN').standing).toBe(4);
    expect(person(await talk('CHEN'), 'CHEN').standing).toBe(4);
    db.raw.exec("UPDATE character_people SET last_talked_on = '2026-01-01', node = NULL");
    expect(person(await talk('CHEN'), 'CHEN').standing).toBe(6);
  });
});

const firstRunFlagsOnly = async () => {
  flag('seen:CHEN.first', 'seen:JIN.first', 'seen:TANAKA.first', 'seen:TANAKA.supplies');
  story('FIRST_RUN', 'DONE');
};

describe('stories', () => {
  it('pays for the first run once, and introduces Jin and Tanaka', async () => {
    await say('CHEN', await talk('CHEN'), 'I just need work');
    expect((await talk('CHEN')).data.overview.stories[0].status).toBe('active');
    db.raw.exec('UPDATE character_people SET node = NULL');
    const money = credits();
    const { current_xp: xp } = me('current_xp');

    deliver();
    expect(person(await ghost.call('GET', '/story'), 'CHEN').news).toBe(true);
    const report = await talk('CHEN');
    expect(report.data.events).toContainEqual({ type: 'STORY_DONE', name: 'First Run', xp: 30, credits: 75 });
    expect(credits()).toBe(money + 75);
    expect(me('current_xp').current_xp).toBe(xp + 30);
    expect(row("SELECT amount, description FROM financial_transactions WHERE description LIKE 'Story%'"))
      .toMatchObject({ amount: 75, description: 'Story: First Run' });
    expect(person(report, 'JIN').news).toBe(true);

    await talk('CHEN');
    expect(credits()).toBe(money + 75);
  });

  it('races Jin, and Chen hears how it went', async () => {
    await firstRun();
    const start = await talk('JIN');
    const race = await say('JIN', start, "We'll see");
    const option = race.data.conversation.options[0];
    expect(option.check).toMatchObject({ name: 'Driving', chance: expect.any(Number) });

    roll(true);
    const won = await say('JIN', race, '[Open the throttle');
    expect(won.data.roll).toMatchObject({ success: true, difficulty: 4 });
    expect(won.data.conversation.lines[0]).toContain('first');
    const help = await say('JIN', won, "You're not fine");
    await say('JIN', help, 'Competition');
    expect(row("SELECT standing FROM character_people WHERE person = 'JIN'").standing).toBe(27);

    db.raw.exec("UPDATE character_people SET node = NULL WHERE person = 'CHEN'");
    const chen = await talk('CHEN');
    expect(chen.data.conversation.options).toHaveLength(1);
    const done = await say('CHEN', chen, 'Jin crashed. I got them out');
    expect(done.data.events).toContainEqual({ type: 'STORY_DONE', name: 'Fresh Meat', xp: 50, credits: 120 });
  });

  it('goes on when a roll fails', async () => {
    await firstRun();
    const race = await say('JIN', await talk('JIN'), "We'll see");
    roll(false);
    const lost = await say('JIN', race, '[Open the throttle');
    expect(lost.data.roll.success).toBe(false);
    expect(lost.data.conversation.lines[0]).toContain('Forty metres');
    expect(lost.data.conversation.options).toHaveLength(3);
  });

  it('takes money for a debt only from someone who has it, and once', async () => {
    await firstRunFlagsOnly();
    flag('JIN_ALLY', 'JIN_DEBT_PLAN', 'JIN_PLAN_SHARE');
    story('JIN_DEBT', 'ACTIVE');
    deliver(3);
    know('JIN', 40);
    setCredits(2499);

    const poor = await talk('JIN');
    expect(poor.data.conversation.options[0]).toMatchObject({ cost: 2500, affordable: false });
    expect(await say('JIN', poor, 'Not any more')).toMatchObject({ code: 'INSUFFICIENT_FUNDS' });

    setCredits(3000);
    const body = { turn: poor.data.conversation.turn, option: 0 };
    const all = await Promise.all([1, 2].map(() => ghost.call('POST', '/story/JIN/say', body)));
    expect(all.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(credits()).toBe(500);
    expect(row("SELECT status FROM character_stories WHERE story = 'JIN_DEBT'").status).toBe('DONE');
    expect(row("SELECT COUNT(*) AS n FROM financial_transactions WHERE transaction_type = 'DEBT_PAYMENT'").n).toBe(1);
    expect(row("SELECT standing FROM character_people WHERE person = 'JIN'").standing).toBe(80);
  });

  it('can go wrong, and leaves a way back', async () => {
    await firstRunFlagsOnly();
    flag('JIN_ALLY', 'JIN_DEBT_PLAN', 'JIN_PLAN_SHARE');
    story('JIN_DEBT', 'ACTIVE');
    deliver(3);
    know('JIN', 40);
    const lost = await say('JIN', await talk('JIN'), "I don't have it");
    expect(lost.data.events).toContainEqual({ type: 'STORY_FAILED', name: 'What Jin Owes', xp: 0, credits: 0 });
    expect(await say('JIN', await talk('JIN'), "It's not too late")).toMatchObject({
      data: { events: expect.arrayContaining([{ type: 'STORY_STARTED', name: 'Back on Their Feet' }]) },
    });
  });
});

describe('a session with Dr. Tanaka', () => {
  it('gives humanity back, for money, once a day', async () => {
    await firstRunFlagsOnly();
    know('TANAKA', 10);
    set('current_humanity = 70');
    setCredits(150);
    const after = await say('TANAKA', await talk('TANAKA'), '[Stay for a session]');
    expect(me('current_humanity').current_humanity).toBe(75);
    expect(credits()).toBe(50);
    expect(after.data.events).toEqual([{ type: 'HUMANITY', change: 5 }, { type: 'PAID', credits: 100 }]);
    const texts = () => after.data.conversation.options.map((o: any) => o.text);
    expect(texts()).not.toContain('[Stay for a session]');

    db.raw.exec("UPDATE character_flags SET set_on = '2026-01-01' WHERE flag LIKE 'daily:%'");
    expect((await talk('TANAKA')).data.conversation.options[0].text).toBe('[Stay for a session]');
  });
});

describe('what friends do', () => {
  it('Jin adds to Driving', async () => {
    const driving = async () => (await getSkillCheckData(db as any, ghost.id, 'DRIVING'))!.totalBonus;
    const before = await driving();
    know('JIN', 50);
    expect(await driving()).toBe(before);
    know('JIN', 51);
    expect(await driving()).toBe(before + 1);
  });

  it('Tanaka halves the price of first aid', async () => {
    setCredits(1000);
    set('current_health = 50, max_health = 100');
    const price = async () => (await ghost.call('GET', '/combat/fights')).data.patchUp.price;
    expect(await price()).toBe(50);
    know('TANAKA', 51);
    expect(await price()).toBe(25);
    const { data } = await ghost.call('POST', '/combat/fights/patch-up');
    expect(data).toMatchObject({ hp: 100, price: 25 });
    expect(credits()).toBe(975);
  });

  it('Tanaka heals as far as the money goes', async () => {
    setCredits(10);
    set('current_health = 50, max_health = 100');
    know('TANAKA', 51);
    expect((await ghost.call('POST', '/combat/fights/patch-up')).data).toMatchObject({ hp: 70, price: 10 });
    expect(credits()).toBe(0);
  });

  it('Chen adds 5% to the pay, on the board and in the hand', async () => {
    const pay = async () =>
      (await ghost.call('GET', '/missions/available')).data.missions.find((m: any) => m.id === 'msn-clinic');
    const before = await pay();
    know('CHEN', 51);
    const after = await pay();
    expect(after.standing_bonus - before.standing_bonus).toBeCloseTo(0.05);
    expect(after.effective_credits).toBe(Math.round(before.base_credits * (1 + after.standing_bonus)));
  });
});

it('counts stories and friends for achievements', async () => {
  await firstRunFlagsOnly();
  know('CHEN', 85);
  const { data } = await ghost.call('GET', '/achievements');
  const find = (code: string) => data.achievements.find((a: any) => a.code === code);
  expect(find('KEPT_WORD')).toMatchObject({ value: 1, ready: true });
  expect(find('KNOWN_FACE')).toMatchObject({ value: 1, ready: false });
  expect(find('FAMILY')).toMatchObject({ ready: true });
});
