/**
 * Surge Protocol - Contract and Loan Routes
 *
 * All of them need a login with a selected character, and work on that character.
 * The POST routes return a note on what happened and the new overview.
 *
 * - GET /contracts - Contracts on offer and signed, loans, and lenders
 * - POST /contracts/:code/sign and /:code/quit
 * - POST /contracts/loans - Borrow
 * - POST /contracts/loans/:id/pay and /:id/ask (for more time)
 * - POST /contracts/loans/:id/face - Meet the collectors; returns the fight
 */

import { Hono, type Context } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { CONTRACTS } from '../../game/contracts';
import { authMiddleware, requireCharacterMiddleware, type AuthVariables } from '../../middleware/auth';
import { FightError } from '../combat/fights';
import { DealError, describeContracts, getCredits, quit, settleContracts, sign, type Me, type Note } from './contracts';
import { askForTime, borrow, describeLoans, faceCollectors, pay } from './loans';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string };
type Env = { Bindings: Bindings; Variables: AuthVariables };

export const contractRoutes = new Hono<Env>();
contractRoutes.use('*', authMiddleware(), requireCharacterMiddleware());

contractRoutes.onError((err, c) => {
  if (!(err instanceof DealError || err instanceof FightError)) throw err;
  return c.json({ success: false, errors: [{ code: err.code, message: err.message }] }, err.status);
});

async function loadMe(db: D1Database, characterId: string): Promise<Me> {
  const [character, credits, standings, factions] = await Promise.all([
    db.prepare('SELECT current_tier AS tier FROM characters WHERE id = ?').bind(characterId).first<{ tier: number }>(),
    getCredits(db, characterId),
    db.prepare('SELECT faction_id AS id, current_value AS value FROM character_reputations WHERE character_id = ?')
      .bind(characterId).all<{ id: string; value: number }>(),
    db.prepare('SELECT id, name FROM factions').all<{ id: string; name: string }>(),
  ]);
  if (!character) throw new DealError('NOT_FOUND', 'Character not found', 404);
  return {
    tier: character.tier,
    credits,
    standings: new Map(standings.results.map((r) => [r.id, r.value])),
    factions: new Map(factions.results.map((r) => [r.id, r.name])),
  };
}

async function overview(db: D1Database, characterId: string) {
  await settleContracts(db, characterId);
  const me = await loadMe(db, characterId);
  const [contracts, loans] = await Promise.all([
    describeContracts(db, characterId, me, Object.keys(CONTRACTS)),
    describeLoans(db, characterId, me),
  ]);
  return { credits: me.credits, ...contracts, ...loans };
}

async function answer(c: Context<Env>, note: Note) {
  return c.json({ success: true, data: { note, overview: await overview(c.env.DB, c.get('characterId')!) } });
}

contractRoutes.get('/', async (c) =>
  c.json({ success: true, data: await overview(c.env.DB, c.get('characterId')!) })
);

contractRoutes.post(
  '/loans',
  zValidator('json', z.object({ lender: z.string(), amount: z.number().int().min(1) })),
  async (c) => {
    const me = await loadMe(c.env.DB, c.get('characterId')!);
    const { lender, amount } = c.req.valid('json');
    return answer(c, await borrow(c.env.DB, c.get('characterId')!, me, lender, amount));
  }
);

contractRoutes.post('/loans/:id/pay', zValidator('json', z.object({ amount: z.number().int().min(1) })), async (c) =>
  answer(c, await pay(c.env.DB, c.get('characterId')!, c.req.param('id'), c.req.valid('json').amount))
);

contractRoutes.post('/loans/:id/ask', async (c) =>
  answer(c, await askForTime(c.env.DB, c.get('characterId')!, c.req.param('id')))
);

contractRoutes.post('/loans/:id/face', async (c) =>
  c.json({ success: true, data: await faceCollectors(c.env.DB, c.get('characterId')!, c.req.param('id')) })
);

contractRoutes.post('/:code/sign', async (c) => {
  const characterId = c.get('characterId')!;
  await settleContracts(c.env.DB, characterId);
  return answer(c, await sign(c.env.DB, characterId, await loadMe(c.env.DB, characterId), c.req.param('code')));
});

contractRoutes.post('/:code/quit', async (c) => {
  await settleContracts(c.env.DB, c.get('characterId')!);
  return answer(c, await quit(c.env.DB, c.get('characterId')!, c.req.param('code')));
});
