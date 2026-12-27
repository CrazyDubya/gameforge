/**
 * Surge Protocol - The market
 *
 * Shops sell a fixed, a rotating and a limited stock, and buy gear back. The
 * price rules live in src/game/economy/shop.ts; this file loads the data and
 * saves the trades.
 *
 * A trade is one batch. Its first statement writes the ledger line, and only if
 * the trade is still possible; everything after it checks for that line. So two
 * requests at once cannot spend the same credits, stock or item twice.
 */

import { nanoid } from 'nanoid';
import { getSkillCheckData } from '../../db';
import { giveItemStatements, type Guard } from '../../db/money';
import { getReputationTier } from '../../game/factions';
import { buyPrice, haggleChange, nextShopDay, rotatingStock, sellPrice, shopDay, standingChange } from '../../game/economy/shop';
import { rollSkillCheck, skillCheckOdds } from '../../game/mechanics/skillCheck';
import { isFighting } from '../combat/fights';

const HAGGLE_SKILL = 'STREETWISE';

export class MarketError extends Error {
  constructor(public code: string, message: string, public status: 400 | 403 | 404 | 409 = 400) {
    super(message);
  }
}

// =============================================================================
// LOADING
// =============================================================================

interface ShopRow {
  id: string;
  name: string;
  description: string | null;
  district: string | null;
  keeper: string | null;
  keeper_note: string | null;
  vendor_type: string;
  specialization: string;
  base_inventory: string;
  rotating_inventory: string;
  limited_stock: string;
  buy_price_modifier: number;
  sell_price_modifier: number;
  haggle_difficulty: number;
  accepts_contraband: number;
  reputation_required: number;
  tier_required: number;
  faction_id: string | null;
  faction_name: string | null;
  standing: number;
  haggle_change: number | null;
  bought: string | null;
}

interface ItemRow {
  id: string;
  name: string;
  description: string | null;
  item_type: string;
  rarity: string;
  base_price: number;
  max_stack_size: number;
  required_tier: number;
  is_illegal: number;
  equipment_slot: string | null;
  use_effects: string | null;
  is_ranged: number | null;
  base_damage_flat: number | null;
  accuracy_modifier: number | null;
  range_short_m: number | null;
  armor_value: number | null;
  agility_penalty: number | null;
}

interface OwnedRow extends ItemRow {
  inventory_id: string;
  quantity: number;
}

const ITEM_COLUMNS = `i.id, i.name, i.description, i.item_type, i.rarity, i.base_price, i.max_stack_size,
  i.required_tier, i.is_illegal, i.equipment_slot, i.use_effects,
  w.is_ranged, w.base_damage_flat, w.accuracy_modifier, w.range_short_m, a.armor_value, a.agility_penalty`;
const ITEM_JOINS = `LEFT JOIN weapon_definitions w ON w.item_id = i.id LEFT JOIN armor_definitions a ON a.item_id = i.id`;

function loadShops(db: D1Database, characterId: string, shopId?: string) {
  return db
    .prepare(
      `SELECT v.*, l.name, l.description, r.name AS district, n.name AS keeper, n.description AS keeper_note,
              f.id AS faction_id, f.name AS faction_name, COALESCE(cr.current_value, 0) AS standing,
              vv.haggle_change, vv.bought
       FROM vendor_inventories v
       JOIN locations l ON l.id = v.location_id
       LEFT JOIN regions r ON r.id = l.region_id
       LEFT JOIN npc_definitions n ON n.id = v.vendor_npc_id
       LEFT JOIN factions f ON f.id = v.faction_required_id
       LEFT JOIN character_reputations cr ON cr.faction_id = f.id AND cr.character_id = ?
       LEFT JOIN vendor_visits vv ON vv.vendor_id = v.id AND vv.character_id = ? AND vv.day = ?
       WHERE ? IS NULL OR v.id = ?
       ORDER BY v.tier_required, v.reputation_required, l.name`
    )
    .bind(characterId, characterId, shopDay(), shopId ?? null, shopId ?? null)
    .all<ShopRow>()
    .then(({ results }) => results);
}

const loadCustomer = async (db: D1Database, characterId: string) => {
  const row = await db
    .prepare(
      `SELECT c.current_tier AS tier, COALESCE(f.primary_currency_balance, 0) AS credits
       FROM characters c LEFT JOIN character_finances f ON f.character_id = c.id WHERE c.id = ?`
    )
    .bind(characterId)
    .first<{ tier: number; credits: number }>();
  if (!row) throw new MarketError('NOT_FOUND', 'Character not found', 404);
  return row;
};

/** Everything the shop has on offer today, and how much of it one customer can buy. */
function stockOf(shop: ShopRow): Map<string, number | null> {
  const base = JSON.parse(shop.base_inventory) as string[];
  const rotating = rotatingStock(JSON.parse(shop.rotating_inventory) as string[], shop.id, shopDay());
  const limited = JSON.parse(shop.limited_stock) as Array<{ item: string; perDay: number }>;
  return new Map<string, number | null>([
    ...[...base, ...rotating].map((item) => [item, null] as const),
    ...limited.map(({ item, perDay }) => [item, perDay] as const),
  ]);
}

const boughtToday = (shop: ShopRow, itemId: string) =>
  (JSON.parse(shop.bought ?? '{}') as Record<string, number>)[itemId] ?? 0;

/** Why the shop will not serve this character, or null. */
function lockReason(shop: ShopRow, tier: number): string | null {
  if (tier < shop.tier_required) return `Needs Tier ${shop.tier_required}`;
  if (shop.faction_id && getReputationTier(shop.standing) === 'HOSTILE') return `${shop.faction_name} wants you gone`;
  if (shop.standing < shop.reputation_required) {
    return `Needs ${shop.reputation_required} standing with ${shop.faction_name}`;
  }
  return null;
}

const priceToBuy = (shop: ShopRow, item: ItemRow) =>
  buyPrice(item.base_price, shop.buy_price_modifier, standingChange(shop.standing), shop.haggle_change ?? 0);

const priceToSell = (shop: ShopRow, item: ItemRow) =>
  sellPrice(item.base_price, shop.sell_price_modifier, shop.haggle_change ?? 0);

function accepts(shop: ShopRow, item: ItemRow): boolean {
  if (item.is_illegal && !shop.accepts_contraband) return false;
  return shop.specialization === '*' || shop.specialization.split(',').includes(item.item_type);
}

/** What the item does, for the shop window. Weapons roll 2d6 plus their damage. */
function describeItem(item: ItemRow) {
  const effects = JSON.parse(item.use_effects ?? '{}') as { healing?: number };
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    type: item.item_type,
    rarity: item.rarity,
    slot: item.equipment_slot,
    requiredTier: item.required_tier,
    isIllegal: item.is_illegal === 1,
    maxStack: item.max_stack_size,
    healing: effects.healing ?? null,
    armor: item.armor_value,
    evasionPenalty: item.agility_penalty,
    weapon: item.base_damage_flat === null ? null : {
      damage: item.base_damage_flat,
      accuracy: item.accuracy_modifier ?? 0,
      range: item.is_ranged ? item.range_short_m : null,
    },
  };
}

const loadOwned = (db: D1Database, characterId: string, inventoryId?: string) =>
  db
    .prepare(
      `SELECT ci.id AS inventory_id, ci.quantity, ${ITEM_COLUMNS}
       FROM character_inventory ci JOIN item_definitions i ON i.id = ci.item_definition_id ${ITEM_JOINS}
       WHERE ci.character_id = ? AND ci.equipped_slot IS NULL AND ci.quantity > 0
         AND ci.is_quest_item = 0 AND ci.is_locked = 0 AND i.is_quest_item = 0 AND i.base_price > 0
         AND (? IS NULL OR ci.id = ?)
       ORDER BY i.item_type, i.name, ci.id`
    )
    .bind(characterId, inventoryId ?? null, inventoryId ?? null)
    .all<OwnedRow>()
    .then(({ results }) => results);

// =============================================================================
// THE MARKET PAGE
// =============================================================================

export async function getMarket(db: D1Database, characterId: string) {
  const [customer, shops, owned, skill, items, equipped] = await Promise.all([
    loadCustomer(db, characterId),
    loadShops(db, characterId),
    loadOwned(db, characterId),
    getSkillCheckData(db, characterId, HAGGLE_SKILL),
    db.prepare(`SELECT ${ITEM_COLUMNS} FROM item_definitions i ${ITEM_JOINS}`).all<ItemRow>(),
    db
      .prepare(
        `SELECT ci.equipped_slot AS slot, ${ITEM_COLUMNS}
         FROM character_inventory ci JOIN item_definitions i ON i.id = ci.item_definition_id ${ITEM_JOINS}
         WHERE ci.character_id = ? AND ci.equipped_slot IS NOT NULL`
      )
      .bind(characterId)
      .all<ItemRow & { slot: string }>(),
  ]);
  const catalog = new Map(items.results.map((i) => [i.id, i]));

  return {
    credits: customer.credits,
    tier: customer.tier,
    restocksAt: nextShopDay(),
    equipped: Object.fromEntries(equipped.results.map((i) => [i.slot, describeItem(i)])),
    owned: owned.map((i) => ({ ...describeItem(i), inventoryId: i.inventory_id, quantity: i.quantity })),
    shops: shops.map((shop) => {
      const locked = lockReason(shop, customer.tier);
      return {
        id: shop.id,
        name: shop.name,
        description: shop.description,
        district: shop.district,
        keeper: shop.keeper,
        keeperNote: shop.keeper_note,
        type: shop.vendor_type,
        faction: shop.faction_id ? { id: shop.faction_id, name: shop.faction_name, standing: shop.standing } : null,
        lockReason: locked,
        standingChange: standingChange(shop.standing),
        haggle: {
          /** null until tried today */
          change: shop.haggle_change,
          chance: skillCheckOdds(skill?.totalBonus ?? 0, shop.haggle_difficulty),
        },
        // A locked shop does not show its stock
        stock: locked ? [] : [...stockOf(shop)].flatMap(([itemId, perDay]) => {
          const item = catalog.get(itemId);
          return item
            ? [{ ...describeItem(item), price: priceToBuy(shop, item), left: perDay === null ? null : Math.max(0, perDay - boughtToday(shop, itemId)) }]
            : [];
        }),
        /** What the shop pays for each inventory row it wants */
        offers: locked ? {} : Object.fromEntries(
          owned.filter((i) => accepts(shop, i)).map((i) => [i.inventory_id, priceToSell(shop, i)])
        ),
      };
    }),
  };
}

// =============================================================================
// TRADING
// =============================================================================

/** The shop, if this character can trade in it right now. */
async function enter(db: D1Database, characterId: string, shopId: string) {
  const [[shop], customer, fighting] = await Promise.all([
    loadShops(db, characterId, shopId),
    loadCustomer(db, characterId),
    isFighting(db, characterId),
  ]);
  if (!shop) throw new MarketError('NOT_FOUND', 'There is no such shop', 404);
  const reason = lockReason(shop, customer.tier);
  if (reason) throw new MarketError('SHOP_LOCKED', reason, 403);
  if (fighting) throw new MarketError('IN_COMBAT', 'Finish your fight first', 409);
  return { shop, customer };
}

const samePrice = (offered: number, actual: number) => {
  if (offered !== actual) throw new MarketError('PRICE_CHANGED', `The price is now ¥${actual}`, 409);
};

const visitStatement = (db: D1Database, characterId: string, shopId: string, day: string) =>
  db
    .prepare('INSERT INTO vendor_visits (character_id, vendor_id, day) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
    .bind(characterId, shopId, day);

export interface BuyRequest {
  itemId: string;
  quantity: number;
  /** The price the player saw, so nobody pays more than that */
  unitPrice: number;
}

export async function buy(db: D1Database, characterId: string, shopId: string, request: BuyRequest) {
  const { itemId, quantity } = request;
  const { shop, customer } = await enter(db, characterId, shopId);
  const stock = stockOf(shop);
  const item = stock.has(itemId)
    ? await db.prepare(`SELECT ${ITEM_COLUMNS} FROM item_definitions i ${ITEM_JOINS} WHERE i.id = ?`).bind(itemId).first<ItemRow>()
    : null;
  if (!item) throw new MarketError('NOT_IN_STOCK', 'They do not have that today', 404);
  if (customer.tier < item.required_tier) throw new MarketError('TIER_REQUIREMENT', `Needs Tier ${item.required_tier}`, 403);
  if (quantity > item.max_stack_size) throw new MarketError('TOO_MANY', `No more than ${item.max_stack_size} at a time`);

  const perDay = stock.get(itemId) ?? null;
  const soldOut = () => new MarketError('SOLD_OUT', 'You cannot buy more of that today', 409);
  if (perDay !== null && boughtToday(shop, itemId) + quantity > perDay) throw soldOut();

  const price = priceToBuy(shop, item);
  samePrice(request.unitPrice, price);
  const total = price * quantity;
  const tooExpensive = () => new MarketError('INSUFFICIENT_FUNDS', `You need ¥${total}`);
  if (customer.credits < total) throw tooExpensive();

  const id = nanoid();
  const day = shopDay();
  const paid: Guard = { sql: 'EXISTS (SELECT 1 FROM financial_transactions WHERE id = ?)', params: [id] };
  const path = `$."${itemId}"`; // itemId is one of the shop's own, not free text
  const visit = [characterId, shopId, day] as const;

  const [, sale] = await db.batch([
    visitStatement(db, ...visit),
    db
      .prepare(
        `INSERT INTO financial_transactions
           (id, character_id, transaction_type, amount, is_income, balance_after, destination_type, destination_id,
            destination_name, description, related_item_id, is_legal)
         SELECT ?, f.character_id, ?, ?, 0, f.primary_currency_balance - ?, 'VENDOR', ?, ?, ?, ?, ?
         FROM character_finances f
         JOIN vendor_visits v ON v.character_id = f.character_id AND v.vendor_id = ? AND v.day = ?
         WHERE f.character_id = ? AND f.primary_currency_balance >= ?
           AND COALESCE(v.haggle_change, 0) = ?
           AND (? IS NULL OR COALESCE(json_extract(v.bought, ?), 0) + ? <= ?)`
      )
      .bind(
        id, shop.accepts_contraband ? 'BLACK_MARKET' : 'PURCHASE', total, total, shopId, shop.name,
        quantity > 1 ? `${quantity}× ${item.name}` : item.name, itemId, item.is_illegal ? 0 : 1,
        shopId, day, characterId, total, shop.haggle_change ?? 0, perDay, path, quantity, perDay
      ),
    db
      .prepare(
        `UPDATE character_finances
         SET primary_currency_balance = primary_currency_balance - ?, total_spent_career = total_spent_career + ?,
             updated_at = datetime('now')
         WHERE character_id = ? AND ${paid.sql}`
      )
      .bind(total, total, characterId, id),
    db
      .prepare(
        `UPDATE vendor_visits SET bought = json_set(bought, ?, COALESCE(json_extract(bought, ?), 0) + ?)
         WHERE character_id = ? AND vendor_id = ? AND day = ? AND ${paid.sql}`
      )
      .bind(path, path, quantity, ...visit, id),
    ...giveItemStatements(db, { characterId, itemId, quantity, from: 'VENDOR', fromId: shopId }, paid),
  ]);

  if (sale!.meta.changes === 0) {
    // Something changed since we looked; say what
    const [now] = await loadShops(db, characterId, shopId);
    samePrice(price, priceToBuy(now!, item));
    if (perDay !== null && boughtToday(now!, itemId) + quantity > perDay) throw soldOut();
    throw tooExpensive();
  }
  return { item: { id: itemId, name: item.name }, quantity, total };
}

export interface SellRequest {
  inventoryId: string;
  quantity: number;
  unitPrice: number;
}

export async function sell(db: D1Database, characterId: string, shopId: string, request: SellRequest) {
  const { inventoryId, quantity } = request;
  const { shop } = await enter(db, characterId, shopId);
  const [item] = await loadOwned(db, characterId, inventoryId);
  const gone = () => new MarketError('NOT_OWNED', 'You do not have that to sell. Take it off first if you are wearing it.', 404);
  if (!item || item.quantity < quantity) throw gone();
  if (!accepts(shop, item)) throw new MarketError('NOT_WANTED', `${shop.name} does not buy that`);

  const price = priceToSell(shop, item);
  samePrice(request.unitPrice, price);
  const total = price * quantity;

  const id = nanoid();
  const paid = 'EXISTS (SELECT 1 FROM financial_transactions WHERE id = ?)';
  const [sale] = await db.batch([
    db
      .prepare(
        `INSERT INTO financial_transactions
           (id, character_id, transaction_type, amount, is_income, balance_after, source_type, source_id, source_name,
            description, related_item_id, is_legal)
         SELECT ?, ci.character_id, 'SALE', ?, 1,
                COALESCE((SELECT primary_currency_balance FROM character_finances WHERE character_id = ci.character_id), 0) + ?,
                'VENDOR', ?, ?, ?, ci.item_definition_id, ?
         FROM character_inventory ci
         WHERE ci.id = ? AND ci.character_id = ? AND ci.equipped_slot IS NULL AND ci.quantity >= ?`
      )
      .bind(
        id, total, total, shopId, shop.name, quantity > 1 ? `${quantity}× ${item.name}` : item.name,
        item.is_illegal ? 0 : 1, inventoryId, characterId, quantity
      ),
    db
      .prepare(
        `INSERT INTO character_finances (id, character_id, primary_currency_balance, total_earned_career)
         SELECT ?, ?, ?, ? WHERE ${paid}
         ON CONFLICT(character_id) DO UPDATE SET
           primary_currency_balance = primary_currency_balance + excluded.primary_currency_balance,
           total_earned_career = total_earned_career + excluded.total_earned_career, updated_at = datetime('now')`
      )
      .bind(nanoid(), characterId, total, total, id),
    db
      .prepare(`UPDATE character_inventory SET quantity = quantity - ? WHERE id = ? AND ${paid}`)
      .bind(quantity, inventoryId, id),
    db.prepare(`DELETE FROM character_inventory WHERE id = ? AND quantity <= 0 AND ${paid}`).bind(inventoryId, id),
  ]);
  if (sale!.meta.changes === 0) throw gone();
  return { item: { id: item.id, name: item.name }, quantity, total };
}

/** One try per shop and day. The result holds for everything bought or sold there until tomorrow. */
export async function haggle(db: D1Database, characterId: string, shopId: string) {
  const { shop } = await enter(db, characterId, shopId);
  const alreadyTried = () => new MarketError('ALREADY_HAGGLED', 'You already haggled here today', 409);
  if (shop.haggle_change !== null) throw alreadyTried();

  const skill = await getSkillCheckData(db, characterId, HAGGLE_SKILL);
  const check = rollSkillCheck(skill?.totalBonus ?? 0, shop.haggle_difficulty);
  const change = haggleChange(check, shop.haggle_difficulty);
  const day = shopDay();
  const [, saved] = await db.batch([
    visitStatement(db, characterId, shopId, day),
    db
      .prepare(
        `UPDATE vendor_visits SET haggle_change = ?
         WHERE character_id = ? AND vendor_id = ? AND day = ? AND haggle_change IS NULL`
      )
      .bind(change, characterId, shopId, day),
  ]);
  if (saved!.meta.changes === 0) throw alreadyTried();
  return { change, roll: check.roll, total: check.total, difficulty: shop.haggle_difficulty };
}

// =============================================================================
// THE LEDGER
// =============================================================================

export async function getLedger(db: D1Database, characterId: string, limit: number, offset: number) {
  const [entries, totals] = await Promise.all([
    db
      .prepare(
        `SELECT id, occurred_at || 'Z' AS occurredAt, transaction_type AS type,
                CASE WHEN is_income = 1 THEN amount ELSE -amount END AS change, balance_after AS balance,
                description, COALESCE(destination_name, source_name) AS place
         FROM financial_transactions WHERE character_id = ?
         ORDER BY occurred_at DESC, rowid DESC LIMIT ? OFFSET ?`
      )
      .bind(characterId, limit, offset)
      .all(),
    db
      .prepare(
        `SELECT COUNT(*) AS entries, COALESCE(SUM(CASE WHEN is_income = 1 THEN amount END), 0) AS earned,
                COALESCE(SUM(CASE WHEN is_income = 0 THEN amount END), 0) AS spent
         FROM financial_transactions WHERE character_id = ?`
      )
      .bind(characterId)
      .first<{ entries: number; earned: number; spent: number }>(),
  ]);
  return { entries: entries.results, totals };
}
