/**
 * Surge Protocol - Record Routes
 *
 * What a courier did, from the records the game keeps anyway. Numbers about all
 * players are for operators only: see /internal/admin/stats.
 *
 * - GET /analytics?days=14 - Deliveries per day, where the money went, and your jobs
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { authMiddleware, requireCharacterMiddleware, type AuthVariables } from '../../middleware/auth';
import { isWeather, WEATHER } from '../../game/weather';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string };

export const analyticsRoutes = new Hono<{ Bindings: Bindings; Variables: AuthVariables }>();
analyticsRoutes.use('*', authMiddleware(), requireCharacterMiddleware());

const DAY_MS = 86_400_000;
/** What counts as delivered, for a row `m` of character_missions. Partial work gains no rating. */
export const DELIVERED = "(m.status = 'COMPLETED' AND m.rating_change > 0)";

analyticsRoutes.get(
  '/',
  zValidator('query', z.object({ days: z.enum(['7', '14', '30']).default('14') })),
  async (c) => {
    const characterId = c.get('characterId')!;
    const days = Number(c.req.valid('query').days);
    const dates = Array.from({ length: days }, (_, i) =>
      new Date(Date.now() - (days - 1 - i) * DAY_MS).toISOString().slice(0, 10)
    );
    // Both 2026-01-01T… and 2026-01-01 … sort after the plain date
    const since = dates[0]!;
    const all = async <T>(sql: string) => (await c.env.DB.prepare(sql).bind(characterId, since).all<T>()).results;
    const runs = `FROM character_missions m JOIN mission_definitions d ON d.id = m.mission_definition_id
      WHERE m.character_id = ? AND m.completed_at >= ?`;

    const [perDay, moneyPerDay, money, jobs, weather] = await Promise.all([
      all<{ day: string; delivered: number; failed: number }>(
        `SELECT substr(m.completed_at, 1, 10) AS day, SUM(${DELIVERED}) AS delivered, SUM(NOT ${DELIVERED}) AS failed ${runs} GROUP BY 1`
      ),
      all<{ day: string; income: number; spent: number }>(
        `SELECT substr(occurred_at, 1, 10) AS day, SUM(amount * is_income) AS income, SUM(amount * (1 - is_income)) AS spent
         FROM financial_transactions WHERE character_id = ? AND occurred_at >= ? GROUP BY 1`
      ),
      all<{ type: string; income: number; spent: number }>(
        `SELECT transaction_type AS type, SUM(amount * is_income) AS income, SUM(amount * (1 - is_income)) AS spent
         FROM financial_transactions WHERE character_id = ? AND occurred_at >= ? GROUP BY 1 ORDER BY SUM(amount) DESC`
      ),
      all<{ name: string; tries: number; delivered: number; pay: number }>(
        `SELECT d.name, COUNT(*) AS tries, SUM(${DELIVERED}) AS delivered, COALESCE(SUM(m.final_pay), 0) AS pay
         ${runs} GROUP BY d.id ORDER BY pay DESC, tries DESC, d.name LIMIT 5`
      ),
      all<{ code: string; tries: number; delivered: number }>(
        `SELECT json_extract(m.current_state, '$.weather') AS code, COUNT(*) AS tries, SUM(${DELIVERED}) AS delivered
         ${runs} AND json_extract(m.current_state, '$.weather') IS NOT NULL GROUP BY 1 ORDER BY tries DESC, code`
      ),
    ]);

    return c.json({
      success: true,
      data: {
        days: dates.map((day) => {
          const work = perDay.find((d) => d.day === day);
          const cash = moneyPerDay.find((d) => d.day === day);
          return {
            day, delivered: work?.delivered ?? 0, failed: work?.failed ?? 0, income: cash?.income ?? 0, spent: cash?.spent ?? 0,
          };
        }),
        money,
        jobs,
        weather: weather.flatMap((w) => (isWeather(w.code) ? [{ ...w, name: WEATHER[w.code].name }] : [])),
      },
    });
  }
);
