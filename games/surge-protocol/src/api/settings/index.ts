/**
 * Surge Protocol - Settings Routes
 *
 * How the game looks to you, and your account. They need a login, but no character.
 *
 * - GET /settings - Your settings (null until you change one) and account
 * - PATCH /settings - Change some of them
 * - PATCH /settings/account - Change your name
 * - POST /settings/password - Change your password; signs out your other devices
 * - POST /settings/sign-out-others
 */

import { Hono, type Context } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import {
  authMiddleware, generateTokenPair, hashPassword, verifyPassword, type AuthVariables,
} from '../../middleware/auth';
import { authRateLimit } from '../../middleware/rateLimit';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string };
type Env = { Bindings: Bindings; Variables: AuthVariables };

const settingsSchema = z
  .object({
    theme: z.enum([
      'neon-decay', 'terminal-noir', 'algorithm-vision', 'brutalist-cargo', 'worn-chrome', 'blood-circuit', 'ghost-protocol',
    ]),
    textSize: z.enum(['normal', 'large', 'larger']),
    /** 'system' follows the device */
    motion: z.enum(['system', 'reduced']),
    /** How long messages stay on the screen */
    messages: z.enum(['normal', 'long', 'stay']),
  })
  .partial()
  .strict();

export const settingsRoutes = new Hono<Env>();
settingsRoutes.use('*', authMiddleware());

async function describe(c: Context<Env>) {
  const row = await c.env.DB
    .prepare(
      `SELECT u.email, u.display_name, u.created_at, u.role = 'ADMIN' AS is_operator, s.settings FROM users u
       LEFT JOIN account_settings s ON s.user_id = u.id WHERE u.id = ?`
    )
    .bind(c.get('userId'))
    .first<{ email: string; display_name: string | null; created_at: string; is_operator: number; settings: string | null }>();
  if (!row) return c.json({ success: false, errors: [{ code: 'NOT_FOUND', message: 'Account not found' }] }, 404);
  return c.json({
    success: true,
    data: {
      account: { email: row.email, displayName: row.display_name, createdAt: row.created_at, isOperator: row.is_operator === 1 },
      settings: row.settings && row.settings !== '{}' ? JSON.parse(row.settings) : null,
    },
  });
}

settingsRoutes.get('/', describe);

settingsRoutes.patch('/', zValidator('json', settingsSchema), async (c) => {
  // json_patch merges, so two devices that change different things both win
  await c.env.DB
    .prepare(
      `INSERT INTO account_settings (user_id, settings) VALUES (?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         settings = json_patch(settings, excluded.settings), updated_at = datetime('now')`
    )
    .bind(c.get('userId'), JSON.stringify(c.req.valid('json')))
    .run();
  return describe(c);
});

settingsRoutes.patch(
  '/account',
  zValidator('json', z.object({ displayName: z.string().trim().min(2).max(50).nullable() })),
  async (c) => {
    await c.env.DB
      .prepare("UPDATE users SET display_name = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(c.req.valid('json').displayName, c.get('userId'))
      .run();
    return describe(c);
  }
);

/** Tokens from before now stop working at once, see isSignedOut. */
const signOutStatement = (db: D1Database, userId: string) =>
  db
    .prepare(
      `INSERT INTO account_settings (user_id, signed_out_at) VALUES (?, ?)
       ON CONFLICT(user_id) DO UPDATE SET signed_out_at = excluded.signed_out_at, updated_at = datetime('now')`
    )
    .bind(userId, Math.floor(Date.now() / 1000));

const freshTokens = (c: Context<Env>) => generateTokenPair(c.get('userId'), c.get('characterId'), c.env.JWT_SECRET);

const passwordSchema = z.object({
  current: z.string(),
  next: z.string().min(8, 'Password must be at least 8 characters').max(200),
});

settingsRoutes.post('/password', authRateLimit(), zValidator('json', passwordSchema), async (c) => {
  const userId = c.get('userId');
  const { current, next } = c.req.valid('json');
  const user = await c.env.DB
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .bind(userId)
    .first<{ password_hash: string }>();
  if (!user || !(await verifyPassword(current, user.password_hash))) {
    return c.json({ success: false, errors: [{ code: 'WRONG_PASSWORD', message: 'That is not your current password' }] }, 400);
  }
  if (current === next) {
    return c.json({ success: false, errors: [{ code: 'SAME_PASSWORD', message: 'That is your password already' }] }, 400);
  }
  // Only if the password is still the one that was checked
  const [changed] = await c.env.DB.batch([
    c.env.DB
      .prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ? AND password_hash = ?")
      .bind(await hashPassword(next), userId, user.password_hash),
    signOutStatement(c.env.DB, userId),
  ]);
  if (!changed?.meta.changes) {
    return c.json({ success: false, errors: [{ code: 'CHANGED', message: 'Your password was just changed. Try again.' }] }, 409);
  }
  return c.json({ success: true, data: await freshTokens(c) });
});

settingsRoutes.post('/sign-out-others', async (c) => {
  await signOutStatement(c.env.DB, c.get('userId')).run();
  return c.json({ success: true, data: await freshTokens(c) });
});
