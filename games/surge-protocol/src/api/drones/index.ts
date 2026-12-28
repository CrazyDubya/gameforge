/**
 * Surge Protocol - Drone Routes
 *
 * All of them need a login with a selected character, and work on that
 * character's drones. The others return a note on what happened and the new overview.
 *
 * - GET /drones - Your drones, the errands, and what is for sale
 * - POST /drones/buy
 * - PATCH /drones/:id - Rename
 * - POST /drones/:id/follow, /stay, /repair, /sell
 * - POST /drones/:id/send, /recall, /collect - Errands
 */

import { Hono, type Context } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { authMiddleware, requireCharacterMiddleware, type AuthVariables } from '../../middleware/auth';
import { getAllFactions } from '../../db';
import { DealError, type Note } from '../contracts/contracts';
import { buy, collect, describeDrones, follow, loadPilot, recall, rename, repair, sell, send, stay } from './drones';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string };
type Env = { Bindings: Bindings; Variables: AuthVariables };

export const droneRoutes = new Hono<Env>();
droneRoutes.use('*', authMiddleware(), requireCharacterMiddleware());

droneRoutes.onError((err, c) => {
  if (!(err instanceof DealError)) throw err;
  return c.json({ success: false, errors: [{ code: err.code, message: err.message }] }, err.status);
});

async function overview(db: D1Database, characterId: string) {
  const [me, factions] = await Promise.all([loadPilot(db, characterId), getAllFactions(db)]);
  const data = await describeDrones(db, characterId, me);
  const named = (id: string) => ({ id, name: factions.find((f) => f.id === id)?.name ?? id });
  return {
    ...data,
    errands: data.errands.map((e) => ({
      ...e, standing: e.standing.map(({ faction, change }) => ({ faction: named(faction), change })),
    })),
  };
}

async function answer(c: Context<Env>, note: Note) {
  return c.json({ success: true, data: { note, overview: await overview(c.env.DB, c.get('characterId')!) } });
}

droneRoutes.get('/', async (c) =>
  c.json({ success: true, data: await overview(c.env.DB, c.get('characterId')!) })
);

droneRoutes.post('/buy', zValidator('json', z.object({ model: z.string() })), async (c) => {
  const characterId = c.get('characterId')!;
  return answer(c, await buy(c.env.DB, characterId, await loadPilot(c.env.DB, characterId), c.req.valid('json').model));
});

droneRoutes.patch('/:id', zValidator('json', z.object({ name: z.string().trim().min(1).max(24) })), async (c) =>
  answer(c, await rename(c.env.DB, c.get('characterId')!, c.req.param('id'), c.req.valid('json').name))
);

droneRoutes.post('/:id/send', zValidator('json', z.object({ errand: z.string() })), async (c) => {
  const characterId = c.get('characterId')!;
  const me = await loadPilot(c.env.DB, characterId);
  return answer(c, await send(c.env.DB, characterId, me, c.req.param('id'), c.req.valid('json').errand));
});

const actions = { follow, stay, repair, sell, recall, collect };
for (const [name, action] of Object.entries(actions)) {
  droneRoutes.post(`/:id/${name}`, async (c) =>
    answer(c, await action(c.env.DB, c.get('characterId')!, c.req.param('id')!))
  );
}
