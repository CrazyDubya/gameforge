/**
 * Surge Protocol - Progression Routes
 *
 * All of them need a login with a selected character, and work on that character.
 *
 * - GET /progression - Tier, points to spend, skills, attributes and tracks
 * - POST /progression/skills/:code - Train a skill for one skill point
 * - POST /progression/attributes/:code - Train an attribute for one attribute point
 * - POST /progression/track - Choose a track, once
 * - POST /progression/specialization - Choose a specialization of that track, once
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { authMiddleware, requireCharacterMiddleware, type AuthVariables } from '../../middleware/auth';
import { chooseSpecialization, chooseTrack, getProgression, ProgressionError, trainAttribute, trainSkill } from './growth';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string };

export const progressionRoutes = new Hono<{ Bindings: Bindings; Variables: AuthVariables }>();
progressionRoutes.use('*', authMiddleware(), requireCharacterMiddleware());

progressionRoutes.onError((err, c) => {
  if (!(err instanceof ProgressionError)) throw err;
  return c.json({ success: false, errors: [{ code: err.code, message: err.message }] }, err.status);
});

progressionRoutes.get('/', async (c) =>
  c.json({ success: true, data: await getProgression(c.env.DB, c.get('characterId')!) })
);

progressionRoutes.post('/skills/:code', async (c) => {
  await trainSkill(c.env.DB, c.get('characterId')!, c.req.param('code'));
  return c.json({ success: true, data: await getProgression(c.env.DB, c.get('characterId')!) });
});

progressionRoutes.post('/attributes/:code', async (c) => {
  await trainAttribute(c.env.DB, c.get('characterId')!, c.req.param('code'));
  return c.json({ success: true, data: await getProgression(c.env.DB, c.get('characterId')!) });
});

progressionRoutes.post('/track', zValidator('json', z.object({ trackId: z.string() })), async (c) => {
  await chooseTrack(c.env.DB, c.get('characterId')!, c.req.valid('json').trackId);
  return c.json({ success: true, data: await getProgression(c.env.DB, c.get('characterId')!) });
});

progressionRoutes.post('/specialization', zValidator('json', z.object({ specializationId: z.string() })), async (c) => {
  await chooseSpecialization(c.env.DB, c.get('characterId')!, c.req.valid('json').specializationId);
  return c.json({ success: true, data: await getProgression(c.env.DB, c.get('characterId')!) });
});
