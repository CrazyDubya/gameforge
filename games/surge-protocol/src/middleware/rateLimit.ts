/**
 * Surge Protocol - Rate limiting
 *
 * Counted by Cloudflare per address and minute; the limits are in wrangler.toml.
 * Nothing is limited in
 * development and in tests.
 */

import type { Context, Next } from 'hono';

/** The bindings: requests with a login, without one, and guesses at a password. */
type Limiter = 'LIMIT_PLAYER' | 'LIMIT_ANONYMOUS' | 'LIMIT_AUTH';
export type RateLimitBindings = Partial<Record<Limiter, RateLimit>>;

async function limit(c: Context, name: Limiter, next: Next) {
  const env = c.env as (RateLimitBindings & { ENVIRONMENT?: string }) | undefined;
  const limiter = env?.ENVIRONMENT === 'development' ? undefined : env?.[name];
  const address = c.req.header('CF-Connecting-IP') ?? 'unknown';
  if (!limiter || (await limiter.limit({ key: address })).success) return next();

  c.header('Retry-After', '60');
  return c.json({
    success: false,
    errors: [{ code: 'RATE_LIMIT_EXCEEDED', message: 'Too many requests. Try again in a minute.' }],
  }, 429);
}

/** For signing in and registering, against guessing passwords. */
export const authRateLimit = () => (c: Context, next: Next) => limit(c, 'LIMIT_AUTH', next);

/** For everything. A page makes about eight requests, and a household shares an address. */
export const dynamicRateLimit = () => (c: Context, next: Next) =>
  limit(c, c.req.header('Authorization')?.startsWith('Bearer ') ? 'LIMIT_PLAYER' : 'LIMIT_ANONYMOUS', next);
