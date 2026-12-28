/**
 * Surge Protocol - Story Routes
 *
 * All of them need a login with a selected character, and work on that character.
 *
 * - GET /story - The people you know, and your stories
 * - POST /story/:person/talk - Start talking, or pick up where you left off
 * - POST /story/:person/say - Answer with one of the options
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { authMiddleware, requireCharacterMiddleware, type AuthVariables } from '../../middleware/auth';
import { getOverview, say, StoryError, talk } from './conversation';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string };

export const storyRoutes = new Hono<{ Bindings: Bindings; Variables: AuthVariables }>();
storyRoutes.use('*', authMiddleware(), requireCharacterMiddleware());

storyRoutes.onError((err, c) => {
  if (!(err instanceof StoryError)) throw err;
  return c.json({ success: false, errors: [{ code: err.code, message: err.message }] }, err.status);
});

storyRoutes.get('/', async (c) =>
  c.json({ success: true, data: await getOverview(c.env.DB, c.get('characterId')!) })
);

storyRoutes.post('/:person/talk', async (c) =>
  c.json({ success: true, data: await talk(c.env.DB, c.get('characterId')!, c.req.param('person')) })
);

const answerSchema = z.object({ turn: z.number().int(), option: z.number().int().min(0) });

storyRoutes.post('/:person/say', zValidator('json', answerSchema), async (c) =>
  c.json({ success: true, data: await say(c.env.DB, c.get('characterId')!, c.req.param('person'), c.req.valid('json')) })
);
