/**
 * Surge Protocol - Achievement Routes
 *
 * All of them need a login with a selected character, and work on that character.
 *
 * - GET /achievements - Every achievement with your progress, and your title
 * - POST /achievements/:code/claim - Take the reward of one you reached
 * - POST /achievements/title - Show a title you earned, or none
 * - GET /achievements/rankings - The best couriers, and where you stand
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { authMiddleware, requireCharacterMiddleware, type AuthVariables } from '../../middleware/auth';
import { AchievementError, chooseTitle, claim, getAchievements, getRankings } from './progress';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string };

export const achievementRoutes = new Hono<{ Bindings: Bindings; Variables: AuthVariables }>();
achievementRoutes.use('*', authMiddleware(), requireCharacterMiddleware());

achievementRoutes.onError((err, c) => {
  if (!(err instanceof AchievementError)) throw err;
  return c.json({ success: false, errors: [{ code: err.code, message: err.message }] }, err.status);
});

achievementRoutes.get('/', async (c) =>
  c.json({ success: true, data: await getAchievements(c.env.DB, c.get('characterId')!) })
);

achievementRoutes.get('/rankings', async (c) =>
  c.json({ success: true, data: { boards: await getRankings(c.env.DB, c.get('characterId')!) } })
);

achievementRoutes.post('/title', zValidator('json', z.object({ code: z.string().nullable() })), async (c) => {
  await chooseTitle(c.env.DB, c.get('characterId')!, c.req.valid('json').code);
  return c.json({ success: true, data: await getAchievements(c.env.DB, c.get('characterId')!) });
});

achievementRoutes.post('/:code/claim', async (c) => {
  await claim(c.env.DB, c.get('characterId')!, c.req.param('code'));
  return c.json({ success: true, data: await getAchievements(c.env.DB, c.get('characterId')!) });
});
