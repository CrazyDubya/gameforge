/**
 * Fights and gear on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../src/index';
import { ENEMIES } from '../../src/game/combat/enemies';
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
const credits = () => row(`SELECT primary_currency_balance b FROM character_finances WHERE character_id = '${ghost.id}'`)?.b ?? 0;
const setCredits = (n: number) =>
  db.raw.exec(`INSERT INTO character_finances (id, character_id, primary_currency_balance) VALUES ('fin', '${ghost.id}', ${n})
    ON CONFLICT(character_id) DO UPDATE SET primary_currency_balance = ${n}`);
const give = (item: string, id = `inv-${item}`, quantity = 1) =>
  db.raw.exec(`INSERT INTO character_inventory (id, character_id, item_definition_id, quantity) VALUES ('${id}', '${ghost.id}', '${item}', ${quantity})`);

/** Every die shows this face. */
const roll = (face: 1 | 4 | 6) => vi.spyOn(Math, 'random').mockReturnValue((face - 0.5) / 6);

const start = async (encounterId = 'enc-toll') => {
  const { data } = await ghost.call('POST', '/combat/fights', { encounterId });
  return data.fight;
};
const turn = (fight: any, body: unknown, player = ghost) => player.call('POST', `/combat/fights/${fight.id}/turn`, body);

/** Leave every enemy one hit from going down. */
const weaken = (hp = 1) => {
  const { id, enemy_participants } = row('SELECT id, enemy_participants FROM combat_instances WHERE ended_at IS NULL');
  const enemies = JSON.parse(enemy_participants).map((e: any) => ({ ...e, hp }));
  db.raw.prepare('UPDATE combat_instances SET enemy_participants = ? WHERE id = ?').run(JSON.stringify(enemies), id);
};

/** Fight until it ends. */
async function finish(fight: any) {
  let state = fight;
  for (let i = 0; i < 60 && !state.outcome; i++) {
    const shot = state.attacks[0];
    const { data } = await turn(state, shot ? { type: 'ATTACK', targetId: shot.targetId, weapon: shot.weapon } : { type: 'END' });
    state = data.fight;
  }
  return state;
}

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db };
  ghost = await newPlayer('ghost');
});

afterEach(() => vi.restoreAllMocks());

describe('fights', () => {
  it('are only for a logged-in character', async () => {
    expect((await client()('GET', '/combat/fights')).status).toBe(401);
    expect((await client()('POST', '/combat/fights', { encounterId: 'enc-toll' })).status).toBe(401);
    // These let anyone rewrite a fight, a character or the city's weather
    expect((await client()('POST', '/combat/instances/x/end', { outcome: 'VICTORY' })).status).toBe(404);
    expect((await client()('POST', '/combat/x/init', {})).status).toBe(404);
    expect((await ghost.call('POST', '/world/set-weather', { weather: 'CLEAR' })).status).toBe(404);
  });

  it('serves every combat catalog from the real tables', async () => {
    for (const path of ['damage-types', 'conditions', 'actions', 'types', 'arenas', 'encounters', 'encounters/enc-toll', 'encounters/enc-toll/preview']) {
      expect((await client()('GET', `/combat/${path}`)).status, path).toBe(200);
    }
  });

  it('only names enemies and items that exist', () => {
    const encounters = db.raw.prepare('SELECT * FROM combat_encounters').all() as any[];
    expect(encounters.length).toBeGreaterThan(5);
    for (const e of encounters) {
      for (const g of JSON.parse(e.enemy_spawn_groups)) expect(ENEMIES, e.id).toHaveProperty(g.type);
      for (const d of JSON.parse(e.item_drops)) expect(row(`SELECT id FROM item_definitions WHERE id = '${d.item}'`), d.item).toBeDefined();
    }
    const steps = db.raw.prepare("SELECT completion_conditions c FROM mission_objectives WHERE objective_type = 'COMBAT'").all() as any[];
    expect(steps.map((s) => JSON.parse(s.c).encounter).sort()).toEqual(['enc-ambush', 'enc-checkpoint']);
  });

  it('lists street fights with their enemies and locks', async () => {
    const { data } = await ghost.call('GET', '/combat/fights');
    expect(data.active).toBeNull();
    expect(data.courier).toMatchObject({ hp: 100, maxHp: 100, tier: 1, armor: 0 });
    expect(data.encounters.map((e: any) => [e.id, e.locked])).toEqual([
      ['enc-toll', false], ['enc-strays', false], ['enc-stripes', true], ['enc-repo', true], ['enc-collector', true],
    ]);
    expect(data.encounters[0].enemies).toEqual([{ name: 'Street Thug', count: 1 }, { name: 'Lookout', count: 1 }]);
  });

  it('pays a win once and closes the fight for a while', async () => {
    const before = credits();
    let fight = await start();
    expect(fight).toMatchObject({ round: 1, outcome: null, isMission: false });
    weaken();
    roll(6);
    fight = await finish(fight);
    expect(fight).toMatchObject({ outcome: 'VICTORY', rewards: { xp: 15, credits: 35, bill: 0 } });
    expect([credits() - before, me().current_xp, me().current_health]).toEqual([35, 15, fight.player.hp]);
    expect(row('SELECT COUNT(*) n, SUM(amount) a, balance_after b FROM financial_transactions')).toEqual({ n: 1, a: 35, b: credits() });
    expect(row('SELECT status, enemies_defeated d FROM combat_instances')).toEqual({ status: 'VICTORY', d: 2 });

    expect((await turn(fight, { type: 'END' })).code).toBe('FIGHT_OVER');
    expect((await ghost.call('POST', '/combat/fights', { encounterId: 'enc-toll' })).code).toBe('ON_COOLDOWN');
    const { data } = await ghost.call('GET', '/combat/fights');
    expect(data.record).toEqual({ wins: 1, losses: 0, escapes: 0, dropped: 2 });
    expect(data.history[0]).toMatchObject({ name: 'The Toll Booth', outcome: 'VICTORY' });
    expect(data.encounters[0].readyAt).not.toBeNull();

    db.raw.exec("UPDATE combat_instances SET ended_at = '2020-01-01T00:00:00.000Z'");
    expect((await ghost.call('POST', '/combat/fights', { encounterId: 'enc-toll' })).status).toBe(201);
  });

  it('counts two identical winning requests once', async () => {
    const fight = await start();
    weaken();
    // One enemy left, in range
    const { enemy_participants } = row('SELECT enemy_participants FROM combat_instances');
    const enemies = JSON.parse(enemy_participants).map((e: any, i: number) => (i ? { ...e, hp: 0 } : { ...e, x: 1, y: 2 }));
    db.raw.prepare('UPDATE combat_instances SET enemy_participants = ?').run(JSON.stringify(enemies));
    const before = credits();
    roll(6);
    const attack = { type: 'ATTACK', targetId: 'enemy-1', weapon: 'melee' };
    // The second request arrives after the first has read the fight and before it saves
    const batch = db.batch.bind(db);
    let second: any;
    vi.spyOn(db, 'batch').mockImplementationOnce(async (statements) => {
      second = await turn(fight, attack);
      return batch(statements);
    });
    expect((await turn(fight, attack)).code).toBe('TURN_ALREADY_TAKEN');
    expect(second.data.fight.outcome).toBe('VICTORY');
    expect([credits() - before, me().current_xp]).toEqual([35, 15]);
  });

  it('drops loot into the inventory', async () => {
    const fight = await start();
    weaken();
    // The 12 that hits is also a high loot roll, so drop everything
    db.raw.exec(`UPDATE combat_encounters SET item_drops = '[{"item":"item-medpatch","chance":100}]'`);
    roll(6);
    expect((await finish(fight)).rewards.items).toEqual([{ id: 'item-medpatch', name: 'Medpatch' }]);
    expect(row('SELECT item_definition_id i, quantity q, acquired_from a FROM character_inventory')).toEqual({ i: 'item-medpatch', q: 1, a: 'COMBAT' });
  });

  it('sends a bill for losing, but never more than you have', async () => {
    setCredits(25);
    const fight = await start();
    db.raw.exec(`UPDATE combat_instances SET player_participants = json_set(player_participants, '$[0].hp', 1)`);
    roll(4);
    let state = fight;
    for (let i = 0; i < 20 && !state.outcome; i++) state = (await turn(state, { type: 'END' })).data.fight;
    expect(state).toMatchObject({ outcome: 'DEFEAT', rewards: { xp: 0, credits: 0, bill: 25 } });
    expect([credits(), me().current_health, me().is_dead]).toEqual([0, 25, 0]);
    expect(row('SELECT transaction_type t, amount a, balance_after b FROM financial_transactions')).toEqual({ t: 'MEDICAL', a: 25, b: 0 });
  });

  it('allows one fight at a time and nobody else in it', async () => {
    const [a, b] = await Promise.all([
      ghost.call('POST', '/combat/fights', { encounterId: 'enc-toll' }),
      ghost.call('POST', '/combat/fights', { encounterId: 'enc-strays' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const fight = (a.data ?? b.data).fight;
    const other = await newPlayer('latchkey');
    expect((await other.call('GET', `/combat/fights/${fight.id}`)).status).toBe(404);
    expect((await turn(fight, { type: 'END' }, other)).status).toBe(404);
    expect((await ghost.call('GET', '/combat/fights')).data.active.id).toBe(fight.id);
  });

  it('refuses fights and turns the rules do not allow', async () => {
    expect((await ghost.call('POST', '/combat/fights', { encounterId: 'enc-repo' })).code).toBe('TIER_REQUIREMENT');
    expect((await ghost.call('POST', '/combat/fights', { encounterId: 'enc-ambush' })).code).toBe('NOT_FOUND');
    const fight = await start();
    expect((await turn(fight, { type: 'MOVE', x: 7, y: 5 })).code).toBe('NOT_ALLOWED');
    expect((await turn(fight, { type: 'ITEM', itemId: 'nope' })).code).toBe('NO_ITEM');
    expect((await turn(fight, { type: 'WIN' })).status).toBe(400);
  });

  it('uses up a medpatch in a fight, once', async () => {
    give('item-medpatch', 'patch', 2);
    db.raw.exec(`UPDATE characters SET current_health = 50 WHERE id = '${ghost.id}'`);
    let fight = await start();
    expect(fight.items).toEqual([{ id: 'patch', name: 'Medpatch', quantity: 2, healing: 30 }]);
    const hp = fight.player.hp;
    fight = (await turn(fight, { type: 'ITEM', itemId: 'patch' })).data.fight;
    expect([fight.player.hp, fight.items[0].quantity]).toEqual([hp + 30, 1]);
    expect((await turn(fight, { type: 'ITEM', itemId: 'patch' })).code).toBe('NOT_ALLOWED');
    expect(row("SELECT quantity q FROM character_inventory WHERE id = 'patch'").q).toBe(1);
    expect((await ghost.call('POST', '/items/inventory/patch/use')).code).toBe('IN_COMBAT');
  });
});

describe('patching up', () => {
  const hurt = (hp: number) => db.raw.exec(`UPDATE characters SET current_health = ${hp} WHERE id = '${ghost.id}'`);

  it('is free to half health and then costs a credit a point', async () => {
    hurt(20);
    setCredits(0);
    expect((await ghost.call('POST', '/combat/fights/patch-up')).data).toEqual({ hp: 50, maxHp: 100, price: 0 });
    expect((await ghost.call('POST', '/combat/fights/patch-up')).code).toBe('INSUFFICIENT_FUNDS');
    setCredits(10);
    expect((await ghost.call('POST', '/combat/fights/patch-up')).data).toEqual({ hp: 60, maxHp: 100, price: 10 });
    setCredits(100);
    expect((await ghost.call('POST', '/combat/fights/patch-up')).data.price).toBe(40);
    expect([me().current_health, credits()]).toEqual([100, 60]);
    expect((await ghost.call('POST', '/combat/fights/patch-up')).code).toBe('NOT_HURT');
  });

  it('charges once for two clicks, and not during a fight', async () => {
    hurt(50);
    setCredits(200);
    await Promise.all([ghost.call('POST', '/combat/fights/patch-up'), ghost.call('POST', '/combat/fights/patch-up')]);
    expect([me().current_health, credits()]).toEqual([100, 150]);
    hurt(50);
    await start();
    expect((await ghost.call('POST', '/combat/fights/patch-up')).code).toBe('IN_COMBAT');
  });
});

describe('a fight on a mission', () => {
  let run: any;
  const act = (actionType: string, targetId?: string, parameters = {}) =>
    ghost.call('POST', `/missions/${run.id}/action`, { actionType, targetId, parameters });
  const cargo = () => row('SELECT cargo_current_condition c FROM character_missions').c;

  beforeEach(async () => {
    run = (await ghost.call('POST', '/missions/msn-underpass/accept')).data.instance;
    expect((await act('COMBAT')).data.result.outcome).toBe('NO_FIGHT');
    await act('INTERACT', 'package');
    await act('MOVE', undefined, { destination: 'underpass' });
  });

  it('completes the step when won, and the delivery can be paid', async () => {
    const { fightId } = (await act('COMBAT')).data.result.details;
    // Asking again returns to the same fight
    expect((await act('COMBAT')).data.result.details.fightId).toBe(fightId);
    const { fight } = (await ghost.call('GET', `/combat/fights/${fightId}`)).data;
    expect(fight.isMission).toBe(true);
    weaken();
    roll(6);
    expect((await finish(fight)).outcome).toBe('VICTORY');
    vi.restoreAllMocks();
    expect((await act('INTERACT', 'customer')).data.canComplete).toBe(true);
    const paid = await ghost.call('POST', `/missions/${run.id}/complete`, { outcome: 'SUCCESS' });
    expect(paid.status).toBe(200);
    expect(cargo()).toBe(100);
  });

  it('damages the cargo when you run, and lets you try again', async () => {
    const first = (await act('COMBAT')).data.result.details.fightId;
    roll(6);
    expect((await turn({ id: first }, { type: 'FLEE' })).data.fight.outcome).toBe('RETREAT');
    expect(cargo()).toBe(90);
    expect(row("SELECT is_completed c FROM mission_checkpoints WHERE checkpoint_type = 'COMBAT'").c).toBe(0);
    const again = (await act('COMBAT')).data.result;
    expect(again.outcome).toBe('FIGHT');
    expect(again.details.fightId).not.toBe(first);
  });

  it('leaves an abandoned mission alone', async () => {
    const { fightId } = (await act('COMBAT')).data.result.details;
    await ghost.call('POST', `/missions/${run.id}/abandon`);
    roll(6);
    expect((await turn({ id: fightId }, { type: 'FLEE' })).status).toBe(200);
    expect(cargo()).toBe(100);
  });
});

describe('gear', () => {
  it('changes how you fight', async () => {
    give('item-monoblade');
    give('item-courier-vest');
    expect((await ghost.call('POST', '/items/inventory/inv-item-monoblade/equip')).data.equipped.slot).toBe('WEAPON_MELEE');
    expect((await ghost.call('POST', '/items/inventory/inv-item-courier-vest/equip')).status).toBe(200);
    const { courier } = (await ghost.call('GET', '/combat/fights')).data;
    expect(courier.armor).toBe(2);
    expect(courier.weapons.map((w: any) => w.name)).toEqual(['Monoblade', 'Dart Pistol']);

    give('item-monoblade', 'second');
    expect((await ghost.call('POST', '/items/inventory/second/equip')).data.unequipped.inventoryId).toBe('inv-item-monoblade');
    expect((await ghost.call('POST', '/items/inventory/second/unequip')).status).toBe(200);
    expect((await ghost.call('GET', '/items/inventory')).data.equipped.map((i: any) => i.code)).toEqual(['COURIER_VEST']);
  });

  it('cannot be equipped if it is not equipment', async () => {
    give('item-medpatch');
    expect((await ghost.call('POST', '/items/inventory/inv-item-medpatch/equip', { slot: 'HEAD' })).code).toBe('NOT_EQUIPABLE');
  });

  it('heals once when the last medpatch is used twice at once', async () => {
    give('item-medpatch');
    db.raw.exec(`UPDATE characters SET current_health = 10 WHERE id = '${ghost.id}'`);
    const results = await Promise.all([1, 2].map(() => ghost.call('POST', '/items/inventory/inv-item-medpatch/use')));
    expect(results.map((r) => r.status).sort()).toEqual([200, 404]);
    expect(me().current_health).toBe(40);
  });

  it('can be thrown away', async () => {
    give('item-medpatch', 'stack', 3);
    expect((await ghost.call('DELETE', '/items/inventory/stack?quantity=2')).data.remainingQuantity).toBe(1);
  });
});
