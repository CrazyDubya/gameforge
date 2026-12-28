/**
 * Achievements, titles and rankings on the real schema.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import app from '../../src/index';
import { addCharacterXP, xpStatement } from '../../src/db';
import { STATS } from '../../src/game/achievements';
import { TIER_XP, tierForXp } from '../../src/game/progression';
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
const deliver = (player: Player, n: number) =>
  db.raw.exec(`UPDATE characters SET total_deliveries = ${n} WHERE id = '${player.id}'`);
const claim = (code: string, player = ghost) => player.call('POST', `/achievements/${code}/claim`);
const find = async (code: string) =>
  (await ghost.call('GET', '/achievements')).data.achievements.find((a: any) => a.code === code);
const credits = () =>
  row(`SELECT primary_currency_balance AS n FROM character_finances WHERE character_id = '${ghost.id}'`).n;

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db, UNFINISHED_API: undefined };
  ghost = await newPlayer('ghost');
});

describe('the list', () => {
  it('needs a login, and has no route to report progress', async () => {
    expect((await client()('GET', '/achievements')).status).toBe(401);
    expect((await client()('GET', '/achievements/rankings')).status).toBe(401);
    expect((await client()('POST', '/achievements/FIRST_DROP/claim')).status).toBe(401);
    expect((await ghost.call('POST', '/achievements/FIRST_DROP/progress', { amount: 1 })).status).toBe(404);
    expect((await ghost.call('POST', '/achievements/FIRST_DROP/unlock')).status).toBe(404);
    expect((await ghost.call('POST', '/leaderboards/any/submit', { score: 9999 })).status).toBe(404);
  });

  it('starts empty for a new courier', async () => {
    const { data } = await ghost.call('GET', '/achievements');
    expect(data.achievements).toHaveLength(35);
    expect(data.achievements.filter((a: any) => a.ready || a.claimedAt)).toEqual([]);
    expect(data).toMatchObject({ points: { earned: 0 }, title: null });
  });

  it('only names stats that exist', () => {
    const used = db.raw.prepare('SELECT DISTINCT counter_type AS stat FROM achievement_definitions').all() as any[];
    for (const { stat } of used) expect(STATS).toHaveProperty(stat);
  });

  it('matches the content it describes', () => {
    expect(row("SELECT COUNT(*) AS n FROM combat_encounters WHERE encounter_type = 'STREET'").n).toBe(5);
    expect(row('SELECT COUNT(*) AS n FROM vendor_inventories').n).toBe(5);
    expect(row("SELECT name FROM combat_encounters WHERE id = 'enc-collector'").name).toBe('The Collector');
  });

  it('counts fights, trades, standing and wars from their own records', async () => {
    const fight = db.raw.prepare(
      `INSERT INTO combat_instances (id, character_id, encounter_id, outcome, ended_at, damage_taken_by_player)
       VALUES (?, ?, ?, ?, '2026-01-01', ?)`
    );
    fight.run('f1', ghost.id, 'enc-toll', 'VICTORY', 5);
    fight.run('f2', ghost.id, 'enc-toll', 'VICTORY', 0);
    fight.run('f3', ghost.id, 'enc-collector', 'VICTORY', 9);
    fight.run('f4', ghost.id, 'enc-strays', 'DEFEAT', 9);
    fight.run('f5', ghost.id, 'enc-ambush', 'VICTORY', 9);
    const visit = db.raw.prepare('INSERT INTO vendor_visits VALUES (?, ?, ?, ?, ?)');
    visit.run(ghost.id, 'shop-nightlight', '2026-01-01', -0.1, '{"item-medpatch":1}');
    visit.run(ghost.id, 'shop-nightlight', '2026-01-02', 0.05, '{"item-medpatch":1}');
    db.raw
      .prepare(
        `INSERT INTO character_reputations (id, character_id, faction_id, current_value)
         SELECT 'r-' || id, ?, id, 35 FROM factions WHERE id = 'fact-union' ON CONFLICT DO UPDATE SET current_value = 35`
      )
      .run(ghost.id);

    expect(await find('HARD_TO_MOVE')).toMatchObject({ value: 4 });
    expect(await find('EVERY_CORNER')).toMatchObject({ value: 2 });
    expect(await find('UNTOUCHED')).toMatchObject({ ready: true });
    expect(await find('DEBT_SETTLED')).toMatchObject({ ready: true });
    expect(await find('EVERY_COUNTER')).toMatchObject({ value: 1 });
    expect(await find('SILVER_TONGUE')).toMatchObject({ value: 1 });
    expect(await find('REVERED')).toMatchObject({ value: 35 });
    expect(await find('A_FRIEND')).toMatchObject({ value: 20, ready: true });
  });

  it('keeps a claimed achievement if the number falls', async () => {
    deliver(ghost, 1);
    await claim('FIRST_DROP');
    deliver(ghost, 0);
    expect(await find('FIRST_DROP')).toMatchObject({ value: 1, ready: false, claimedAt: expect.any(String) });
  });
});

describe('claiming', () => {
  it('pays XP and credits, and writes the ledger', async () => {
    deliver(ghost, 10);
    const before = credits();
    const { data } = await claim('REGULAR');
    expect(data.points.earned).toBe(10);
    expect(credits()).toBe(before + 100);
    expect(row(`SELECT current_xp, lifetime_xp FROM characters WHERE id = '${ghost.id}'`)).toEqual({ current_xp: 25, lifetime_xp: 25 });
    expect(row('SELECT description, amount, balance_after FROM financial_transactions')).toEqual({
      description: 'Achievement: A Regular', amount: 100, balance_after: before + 100,
    });
  });

  it('refuses what is not reached or does not exist, and pays nothing', async () => {
    const before = credits();
    expect((await claim('FIRST_DROP')).code).toBe('NOT_REACHED');
    expect((await claim('NOPE')).status).toBe(404);
    expect(credits()).toBe(before);
    expect(row(`SELECT lifetime_xp AS n FROM characters WHERE id = '${ghost.id}'`).n).toBe(0);
  });

  it('pays once, even for five clicks at once', async () => {
    deliver(ghost, 1);
    const before = credits();
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => claim('FIRST_DROP')));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409]);
    expect(credits()).toBe(before + 25);
    expect(row(`SELECT lifetime_xp AS n FROM characters WHERE id = '${ghost.id}'`).n).toBe(10);
  });

  it('can raise the tier', async () => {
    db.raw.exec(`UPDATE characters SET lifetime_xp = 95, total_deliveries = 1 WHERE id = '${ghost.id}'`);
    await claim('FIRST_DROP');
    expect(row(`SELECT current_tier AS n FROM characters WHERE id = '${ghost.id}'`).n).toBe(2);
  });
});

describe('XP in the database', () => {
  it('reaches the same tier as the rules, and never loses one', async () => {
    for (const start of TIER_XP) {
      for (const total of [start, start + 1, Math.max(0, start - 1)]) {
        db.raw.exec(`UPDATE characters SET current_tier = 1, lifetime_xp = 0 WHERE id = '${ghost.id}'`);
        await xpStatement(db as any, ghost.id, total).run();
        expect(row(`SELECT current_tier AS n FROM characters WHERE id = '${ghost.id}'`).n, `${total}`).toBe(tierForXp(total));
      }
    }
    db.raw.exec(`UPDATE characters SET current_tier = 5, lifetime_xp = 0 WHERE id = '${ghost.id}'`);
    await addCharacterXP(db as any, ghost.id, 10);
    expect(row(`SELECT current_tier AS n FROM characters WHERE id = '${ghost.id}'`).n).toBe(5);
  });
});

describe('titles', () => {
  const setTitle = (code: string | null) => ghost.call('POST', '/achievements/title', { code });

  it('can be shown once earned, changed and removed', async () => {
    expect((await setTitle('ROAD_WORN')).code).toBe('NOT_EARNED');
    deliver(ghost, 200);
    expect((await setTitle('ROAD_WORN')).code).toBe('NOT_EARNED'); // reached, but not claimed
    await claim('ROAD_WORN');
    await claim('GRID_LEGEND');
    await claim('FIRST_DROP');
    expect((await setTitle('ROAD_WORN')).data.title).toEqual({ code: 'ROAD_WORN', text: 'Road Worn' });
    expect((await setTitle('GRID_LEGEND')).data.title.code).toBe('GRID_LEGEND');
    expect((await setTitle('FIRST_DROP')).code).toBe('NOT_EARNED'); // has no title
    expect((await setTitle(null)).data.title).toBeNull();
  });
});

describe('rankings', () => {
  const deliveries = async () =>
    (await ghost.call('GET', '/achievements/rankings')).data.boards.find((b: any) => b.stat === 'DELIVERIES').entries;

  it('rank couriers, share a place on a tie, and show titles', async () => {
    expect(await deliveries()).toEqual([]);
    const [nova, rook] = [await newPlayer('nova'), await newPlayer('rook')];
    deliver(ghost, 50);
    deliver(nova, 60);
    deliver(rook, 50);
    await claim('ROAD_WORN');
    await ghost.call('POST', '/achievements/title', { code: 'ROAD_WORN' });
    expect(await deliveries()).toEqual([
      { rank: 1, handle: 'nova', tier: 1, score: 60, isMe: false, title: null },
      { rank: 2, handle: 'ghost', tier: 1, score: 50, isMe: true, title: 'Road Worn' },
      { rank: 2, handle: 'rook', tier: 1, score: 50, isMe: false, title: null },
    ]);
  });

  it('show ten, and you below them', async () => {
    const copy = db.raw.prepare(
      `INSERT INTO characters (id, player_id, legal_name, handle, omnideliver_id, total_deliveries)
       SELECT ?, player_id, 'Someone', ?, ?, ? FROM characters WHERE id = ?`
    );
    for (let i = 1; i <= 12; i++) copy.run(`c${i}`, `courier${i}`, `OD-${i}`, 100 + i, ghost.id);
    deliver(ghost, 1);
    const entries = await deliveries();
    expect(entries).toHaveLength(11);
    expect(entries.at(-1)).toMatchObject({ rank: 13, handle: 'ghost', isMe: true });
    expect(JSON.stringify(entries)).not.toContain('Someone');
  });
});
