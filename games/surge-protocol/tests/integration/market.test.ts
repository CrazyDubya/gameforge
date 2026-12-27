/**
 * Shops, haggling and the ledger on the real schema.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../../src/index';
import { buyPrice, haggleChange, rotatingStock, sellPrice, standingChange } from '../../src/game/economy/shop';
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
const rows = (sql: string) => db.raw.prepare(sql).all() as any[];
const credits = (id = ghost.id) => row(`SELECT primary_currency_balance b FROM character_finances WHERE character_id = '${id}'`)?.b ?? 0;
const setCredits = (n: number) =>
  db.raw.exec(`INSERT INTO character_finances (id, character_id, primary_currency_balance) VALUES ('fin', '${ghost.id}', ${n})
    ON CONFLICT(character_id) DO UPDATE SET primary_currency_balance = ${n}`);
const setTier = (n: number) => db.raw.exec(`UPDATE characters SET current_tier = ${n} WHERE id = '${ghost.id}'`);
const setStanding = (faction: string, n: number) =>
  db.raw.exec(`DELETE FROM character_reputations WHERE character_id = '${ghost.id}' AND faction_id = '${faction}';
    INSERT INTO character_reputations (id, character_id, faction_id, current_value) VALUES ('rep-${faction}', '${ghost.id}', '${faction}', ${n})`);
const give = (item: string, quantity = 1, extra = '') => {
  db.raw.exec(`INSERT INTO character_inventory (id, character_id, item_definition_id, quantity) VALUES ('inv-${item}', '${ghost.id}', '${item}', ${quantity})`);
  if (extra) db.raw.exec(`UPDATE character_inventory SET ${extra} WHERE id = 'inv-${item}'`);
};
const owned = (item: string) =>
  row(`SELECT COALESCE(SUM(quantity), 0) n FROM character_inventory WHERE character_id = '${ghost.id}' AND item_definition_id = '${item}'`).n;
const ledger = () => rows(`SELECT * FROM financial_transactions WHERE character_id = '${ghost.id}' ORDER BY rowid`);

/** Every die shows this face. */
const roll = (face: 1 | 4 | 6) => vi.spyOn(Math, 'random').mockReturnValue((face - 0.5) / 6);

const shop = async (id: string) => (await ghost.call('GET', '/economy/market')).data.shops.find((s: any) => s.id === id);
const buy = (shopId: string, itemId: string, unitPrice: number, quantity = 1) =>
  ghost.call('POST', `/economy/vendors/${shopId}/buy`, { itemId, quantity, unitPrice });
const sell = (shopId: string, item: string, unitPrice: number, quantity = 1) =>
  ghost.call('POST', `/economy/vendors/${shopId}/sell`, { inventoryId: `inv-${item}`, quantity, unitPrice });

beforeEach(async () => {
  db = new SqliteD1();
  env = { ...createMockEnv(), DB: db };
  ghost = await newPlayer('ghost');
  setCredits(1000);
});

afterEach(() => vi.restoreAllMocks());

describe('the market', () => {
  it('is only for a logged-in character', async () => {
    for (const [method, path] of [['GET', 'market'], ['GET', 'ledger'], ['POST', 'vendors/shop-surplus/haggle']] as const) {
      expect((await client()(method, `/economy/${path}`)).status, path).toBe(401);
    }
  });

  it('only stocks items that exist', () => {
    for (const v of rows('SELECT * FROM vendor_inventories')) {
      const items = [
        ...JSON.parse(v.base_inventory), ...JSON.parse(v.rotating_inventory),
        ...JSON.parse(v.limited_stock).map((s: any) => s.item),
      ];
      for (const item of items) expect(row(`SELECT id FROM item_definitions WHERE id = '${item}' AND base_price > 0`), item).toBeDefined();
    }
  });

  it('shows open shops with prices and locked ones with the reason', async () => {
    const { data } = await ghost.call('GET', '/economy/market');
    expect(data.credits).toBe(1000);
    expect(data.shops).toHaveLength(5);
    const pharmacy = data.shops.find((s: any) => s.id === 'shop-nightlight');
    expect(pharmacy).toMatchObject({ lockReason: null, keeper: 'Ambrose Quill' });
    expect(pharmacy.stock.find((i: any) => i.id === 'item-medpatch')).toMatchObject({ price: 40, left: null, healing: 30 });
    expect(pharmacy.stock.find((i: any) => i.id === 'item-trauma-kit')).toMatchObject({ left: 2 });
    const outfitters = data.shops.find((s: any) => s.id === 'shop-outfitters');
    expect(outfitters).toMatchObject({ lockReason: 'Needs Tier 2', stock: [], offers: {} });

    setTier(2);
    expect((await shop('shop-crate')).lockReason).toMatch(/^Needs 20 standing/);
    setStanding('fact-circuit', 20);
    expect((await shop('shop-crate')).lockReason).toBeNull();
    setStanding('fact-circuit', -80);
    expect((await shop('shop-crate')).lockReason).toMatch(/wants you gone$/);
  });
});

describe('buying', () => {
  it('takes the credits, gives the item and writes the ledger', async () => {
    const { status, data } = await buy('shop-nightlight', 'item-medpatch', 40, 3);
    expect(status).toBe(200);
    expect(data).toMatchObject({ quantity: 3, total: 120 });
    expect(credits()).toBe(880);
    expect(owned('item-medpatch')).toBe(3);
    expect(ledger()).toMatchObject([
      { transaction_type: 'PURCHASE', amount: 120, is_income: 0, balance_after: 880, destination_name: 'Nightlight Pharmacy' },
    ]);
  });

  it('refuses what the shop does not sell, and prices the player did not see', async () => {
    expect((await buy('shop-nightlight', 'item-monoblade', 320)).code).toBe('NOT_IN_STOCK');
    expect((await buy('shop-nightlight', 'item-medpatch', 1)).code).toBe('PRICE_CHANGED');
    expect((await buy('shop-nightlight', 'item-trauma-kit', 190)).code).toBe('TIER_REQUIREMENT');
    expect((await buy('shop-outfitters', 'item-helmet', 231)).code).toBe('SHOP_LOCKED');
    expect((await buy('shop-nowhere', 'item-helmet', 231)).status).toBe(404);
    expect((await buy('shop-nightlight', 'item-medpatch', 40, 0)).status).toBe(400);
    expect((await buy('shop-nightlight', 'item-medpatch', 40, 99)).code).toBe('TOO_MANY');
    setCredits(39);
    expect((await buy('shop-nightlight', 'item-medpatch', 40)).code).toBe('INSUFFICIENT_FUNDS');
    expect(credits()).toBe(39);
    expect(ledger()).toHaveLength(0);
  });

  it('limits scarce stock per day', async () => {
    setTier(2);
    expect((await buy('shop-nightlight', 'item-trauma-kit', 190, 2)).status).toBe(200);
    expect((await shop('shop-nightlight')).stock.find((i: any) => i.id === 'item-trauma-kit').left).toBe(0);
    expect((await buy('shop-nightlight', 'item-trauma-kit', 190)).code).toBe('SOLD_OUT');
    // Yesterday's visit does not count today
    db.raw.exec("UPDATE vendor_visits SET day = '2000-01-01'");
    expect((await buy('shop-nightlight', 'item-trauma-kit', 190)).status).toBe(200);
  });

  it('cannot spend the same credits or stock twice at once', async () => {
    setCredits(50);
    const both = await Promise.all([buy('shop-nightlight', 'item-medpatch', 40), buy('shop-nightlight', 'item-medpatch', 40)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 400]);
    expect([credits(), owned('item-medpatch'), ledger().length]).toEqual([10, 1, 1]);

    setTier(2);
    setCredits(1000);
    const kits = await Promise.all([1, 2, 3].map(() => buy('shop-nightlight', 'item-trauma-kit', 190)));
    expect(kits.filter((r) => r.status === 200)).toHaveLength(2);
    expect(owned('item-trauma-kit')).toBe(2);
  });

  it('keeps stacks within their size', async () => {
    const max = row("SELECT max_stack_size m FROM item_definitions WHERE id = 'item-stim'").m;
    await buy('shop-nightlight', 'item-stim', 95, max);
    await buy('shop-nightlight', 'item-stim', 95, 2);
    await buy('shop-nightlight', 'item-stim', 95, 1);
    expect(rows('SELECT quantity q FROM character_inventory').map((r) => r.q).sort()).toEqual([3, 3]);
  });

  it('is not possible in the middle of a fight', async () => {
    await ghost.call('POST', '/combat/fights', { encounterId: 'enc-toll' });
    expect((await buy('shop-nightlight', 'item-medpatch', 40)).code).toBe('IN_COMBAT');
  });

  it('sells gear that can be worn', async () => {
    expect((await buy('shop-surplus', 'item-helmet', 231)).status).toBe(200);
    expect((await buy('shop-surplus', 'item-nailer', 198)).status).toBe(200);
    for (const { id } of rows('SELECT id FROM character_inventory')) {
      expect((await ghost.call('POST', `/items/inventory/${id}/equip`)).status).toBe(200);
    }
    const { data } = await ghost.call('GET', '/combat/fights');
    expect(data.courier.armor).toBe(1);
    expect(data.courier.weapons.map((w: any) => w.name)).toContain('Nailer');
    expect(Object.keys((await ghost.call('GET', '/economy/market')).data.equipped)).toHaveLength(2);
  });
});

describe('selling', () => {
  it('pays the offer and takes the item', async () => {
    give('item-medpatch', 3);
    expect((await shop('shop-nightlight')).offers).toEqual({ 'inv-item-medpatch': 20 });
    expect((await sell('shop-nightlight', 'item-medpatch', 20, 2)).data).toMatchObject({ total: 40 });
    expect([credits(), owned('item-medpatch')]).toEqual([1040, 1]);
    expect((await sell('shop-nightlight', 'item-medpatch', 20, 2)).code).toBe('NOT_OWNED');
    expect((await sell('shop-nightlight', 'item-medpatch', 20)).status).toBe(200);
    expect(rows('SELECT id FROM character_inventory')).toHaveLength(0);
    expect(ledger()[0]).toMatchObject({ transaction_type: 'SALE', amount: 40, is_income: 1, balance_after: 1040 });
  });

  it('sells one item once', async () => {
    give('item-monoblade');
    const both = await Promise.all([sell('shop-stripes', 'item-monoblade', 160), sell('shop-stripes', 'item-monoblade', 160)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 404]);
    expect([credits(), ledger().length]).toEqual([1160, 1]);
  });

  it.each(["equipped_slot = 'WEAPON_MELEE'", 'is_locked = 1', 'is_quest_item = 1'])('refuses items with %s', async (state) => {
    give('item-monoblade', 1, state);
    expect((await sell('shop-stripes', 'item-monoblade', 160)).code).toBe('NOT_OWNED');
  });

  it("refuses other people's items, unwanted types and contraband", async () => {
    give('item-monoblade');
    expect((await sell('shop-nightlight', 'item-monoblade', 160)).code).toBe('NOT_WANTED');
    give('item-widow');
    expect((await sell('shop-stripes', 'item-widow', 850)).code).toBe('NOT_WANTED');
    setTier(2);
    setStanding('fact-circuit', 20);
    expect((await sell('shop-crate', 'item-widow', 935)).status).toBe(200);
    expect(ledger()[0].is_legal).toBe(0);

    const other = await newPlayer('other');
    const stolen = await other.call('POST', '/economy/vendors/shop-stripes/sell', { inventoryId: 'inv-item-monoblade', quantity: 1, unitPrice: 160 });
    expect(stolen.code).toBe('NOT_OWNED');
  });
});

describe('haggling', () => {
  it('works once a day, for that shop only', async () => {
    roll(6);
    const { data } = await ghost.call('POST', '/economy/vendors/shop-nightlight/haggle');
    expect(data.change).toBe(-0.15);
    expect((await ghost.call('POST', '/economy/vendors/shop-nightlight/haggle')).code).toBe('ALREADY_HAGGLED');
    expect((await shop('shop-nightlight')).stock.find((i: any) => i.id === 'item-medpatch').price).toBe(34);
    expect((await shop('shop-surplus')).haggle.change).toBeNull();
    expect((await buy('shop-nightlight', 'item-medpatch', 40)).code).toBe('PRICE_CHANGED');
    expect((await buy('shop-nightlight', 'item-medpatch', 34)).status).toBe(200);
  });

  it('counts one try when two arrive at once', async () => {
    const tries = await Promise.all([1, 2].map(() => ghost.call('POST', '/economy/vendors/shop-surplus/haggle')));
    expect(tries.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('can go wrong', async () => {
    roll(1);
    await ghost.call('POST', '/economy/vendors/shop-nightlight/haggle');
    expect((await shop('shop-nightlight')).stock.find((i: any) => i.id === 'item-medpatch').price).toBe(42);
    expect(haggleChange({ roll: 4, total: 5, success: false }, 7)).toBe(0);
    expect(haggleChange({ roll: 8, total: 8, success: true }, 7)).toBe(-0.1);
  });
});

describe('prices', () => {
  it('follow standing with the owner', async () => {
    expect([90, 60, 20, 0, -30].map(standingChange).map((n) => n + 0)).toEqual([-0.2, -0.1, -0.05, 0, 0.1]);
    setStanding('fact-union', 90);
    expect((await shop('shop-nightlight')).stock.find((i: any) => i.id === 'item-medpatch').price).toBe(32);
  });

  it('never allow buying low and selling high', () => {
    const vendors = rows('SELECT * FROM vendor_inventories');
    for (const item of rows('SELECT * FROM item_definitions WHERE base_price > 0')) {
      const best = Math.max(...vendors.map((v) => sellPrice(item.base_price, v.sell_price_modifier, -0.15)));
      const cheapest = Math.min(
        ...vendors.map((v) => buyPrice(item.base_price, v.buy_price_modifier, v.faction_required_id ? standingChange(100) : 0, -0.15))
      );
      expect(cheapest, item.id).toBeGreaterThan(best);
    }
  });

  it('rotate daily, the same for everyone', () => {
    const pool = ['a', 'b', 'c', 'd'];
    const days = Array.from({ length: 60 }, (_, i) => rotatingStock(pool, 'shop', `day-${i}`));
    expect(days.every((d) => d.length === 2 && d[0] !== d[1])).toBe(true);
    expect(rotatingStock(pool, 'shop', 'day-1')).toEqual(days[1]);
    expect(new Set(days.map((d) => [...d].sort().join())).size).toBe(6);
  });
});

describe('the ledger', () => {
  it('explains every change of the balance', async () => {
    roll(6);
    await buy('shop-nightlight', 'item-medpatch', 40);
    db.raw.exec(`UPDATE characters SET current_health = max_health - 10 WHERE id = '${ghost.id}'`);
    expect((await ghost.call('POST', '/combat/fights/patch-up')).status).toBe(200);

    const { data } = await ghost.call('GET', '/economy/ledger');
    expect(data.entries.map((e: any) => e.type)).toEqual(['MEDICAL', 'PURCHASE']);
    expect(data.totals).toEqual({ entries: 2, earned: 0, spent: 50 });
    expect(data.entries[0].balance).toBe(credits());
    expect(Number.isNaN(Date.parse(data.entries[0].occurredAt))).toBe(false);
    expect((await ghost.call('GET', '/economy/ledger?limit=1&offset=1')).data.entries[0].type).toBe('PURCHASE');
  });

  it('is private to the character', async () => {
    await buy('shop-nightlight', 'item-medpatch', 40);
    const other = await newPlayer('other');
    expect((await other.call('GET', '/economy/ledger')).data.entries).toEqual([]);
  });
});

describe('unfinished sections', () => {
  it('are off unless the environment turns them on', async () => {
    env.UNFINISHED_API = undefined;
    for (const [method, path] of [
      ['GET', '/abilities'], ['GET', '/achievements'], ['POST', '/analytics/events'], ['POST', '/contracts/debts'],
      ['GET', '/dialogue/trees'], ['GET', '/drones'], ['GET', '/npcs'], ['POST', '/procedural/loot/x/roll'],
      ['POST', '/progression/character/experience/add'], ['GET', '/settings/player'], ['GET', '/story/arcs'],
      ['POST', '/worldstate/weather'], ['GET', '/blackmarket/contacts'],
    ] as const) {
      expect((await client()(method, path, method === 'POST' ? {} : undefined)).status, path).toBe(404);
    }
    expect((await ghost.call('GET', '/economy/market')).status).toBe(200);
  });
});
