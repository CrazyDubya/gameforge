/**
 * Surge Protocol - Economy Routes
 *
 * All of them need a login with a selected character.
 *
 * - GET /economy/market - Shops with today's stock and prices, and what they pay
 * - POST /economy/vendors/:id/buy - Buy from a shop
 * - POST /economy/vendors/:id/sell - Sell to a shop
 * - POST /economy/vendors/:id/haggle - Haggle, once per shop and day
 * - GET /economy/ledger - Every credit in and out
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { authMiddleware, requireCharacterMiddleware, type AuthVariables } from '../../middleware/auth';
import { buy, getLedger, getMarket, haggle, MarketError, sell } from './market';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string };

const quantity = z.number().int().min(1).max(100).default(1);
const unitPrice = z.number().int().min(0);

export const economyRoutes = new Hono<{ Bindings: Bindings; Variables: AuthVariables }>();
economyRoutes.use('*', authMiddleware(), requireCharacterMiddleware());

economyRoutes.onError((err, c) => {
  if (!(err instanceof MarketError)) throw err;
  return c.json({ success: false, errors: [{ code: err.code, message: err.message }] }, err.status);
});

economyRoutes.get('/market', async (c) =>
  c.json({ success: true, data: await getMarket(c.env.DB, c.get('characterId')!) })
);

economyRoutes.post(
  '/vendors/:id/buy',
  zValidator('json', z.object({ itemId: z.string(), quantity, unitPrice })),
  async (c) =>
    c.json({ success: true, data: await buy(c.env.DB, c.get('characterId')!, c.req.param('id'), c.req.valid('json')) })
);

economyRoutes.post(
  '/vendors/:id/sell',
  zValidator('json', z.object({ inventoryId: z.string(), quantity, unitPrice })),
  async (c) =>
    c.json({ success: true, data: await sell(c.env.DB, c.get('characterId')!, c.req.param('id'), c.req.valid('json')) })
);

economyRoutes.post('/vendors/:id/haggle', async (c) =>
  c.json({ success: true, data: await haggle(c.env.DB, c.get('characterId')!, c.req.param('id')) })
);

const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

economyRoutes.get('/ledger', zValidator('query', pageSchema), async (c) => {
  const { limit, offset } = c.req.valid('query');
  return c.json({ success: true, data: await getLedger(c.env.DB, c.get('characterId')!, limit, offset) });
});
