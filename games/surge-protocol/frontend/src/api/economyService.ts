/**
 * Economy Service - API layer for shops and the ledger
 *
 * Endpoints:
 * - GET /api/economy/market - Shops with today's stock and prices, and what they pay
 * - POST /api/economy/vendors/:id/buy - Buy from a shop
 * - POST /api/economy/vendors/:id/sell - Sell to a shop
 * - POST /api/economy/vendors/:id/haggle - Haggle, once per shop and day
 * - GET /api/economy/ledger - Every credit in and out
 */

import { api } from './client';

export interface ShopItem {
  id: string;
  name: string;
  description: string | null;
  type: string;
  rarity: string;
  slot: string | null;
  requiredTier: number;
  isIllegal: boolean;
  maxStack: number;
  healing: number | null;
  armor: number | null;
  evasionPenalty: number | null;
  weapon: { damage: number; accuracy: number; range: number | null } | null;
}

export interface StockItem extends ShopItem {
  price: number;
  /** How many this character can still buy today; null is no limit */
  left: number | null;
}

export interface OwnedItem extends ShopItem {
  inventoryId: string;
  quantity: number;
}

export interface Shop {
  id: string;
  name: string;
  description: string | null;
  district: string | null;
  keeper: string | null;
  keeperNote: string | null;
  type: string;
  faction: { id: string; name: string; standing: number } | null;
  /** Why the shop will not serve this character, or null */
  lockReason: string | null;
  /** Price change from standing; -0.1 is 10% off */
  standingChange: number;
  haggle: { change: number | null; chance: number };
  stock: StockItem[];
  /** Inventory id to the price this shop pays for one */
  offers: Record<string, number>;
}

export interface Market {
  credits: number;
  tier: number;
  restocksAt: string;
  /** Slot to the item worn there */
  equipped: Record<string, ShopItem>;
  owned: OwnedItem[];
  shops: Shop[];
}

export interface TradeResult {
  item: { id: string; name: string };
  quantity: number;
  total: number;
}

export interface HaggleResult {
  change: number;
  roll: number;
  total: number;
  difficulty: number;
}

export interface LedgerEntry {
  id: string;
  occurredAt: string;
  type: string;
  change: number;
  balance: number;
  description: string | null;
  place: string | null;
}

export interface Ledger {
  entries: LedgerEntry[];
  totals: { entries: number; earned: number; spent: number };
}

export const economyService = {
  getMarket: () => api.get<Market>('/economy/market'),
  buy: (shopId: string, trade: { itemId: string; quantity: number; unitPrice: number }) =>
    api.post<TradeResult>(`/economy/vendors/${shopId}/buy`, trade),
  sell: (shopId: string, trade: { inventoryId: string; quantity: number; unitPrice: number }) =>
    api.post<TradeResult>(`/economy/vendors/${shopId}/sell`, trade),
  haggle: (shopId: string) => api.post<HaggleResult>(`/economy/vendors/${shopId}/haggle`),
  getLedger: (offset = 0, limit = 20) =>
    api.get<Ledger>('/economy/ledger', { params: { offset: String(offset), limit: String(limit) } }),
};
