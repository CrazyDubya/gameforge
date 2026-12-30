/**
 * Surge Protocol - Balance Routes
 *
 * What players do, next to what the game's numbers should do (game/balance.ts).
 * For operators only.
 *
 * - GET /balance?days=30
 */

import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { adminMiddleware } from '../../middleware/admin';
import { expectTier, type TierPoints } from '../../game/balance';
import { findContract } from '../../game/contracts';
import { ERRANDS, findModel, REPAIR_SHARE, SMOOTH_DAMAGE } from '../../game/drones';
import { findLender } from '../../game/loans';
import { skillCheckOdds } from '../../game/mechanics/skillCheck';
import { TIER_XP } from '../../game/progression';
import { DELIVERED } from '../analytics';

type Bindings = { DB: D1Database; CACHE: KVNamespace; JWT_SECRET: string; CF_MASTER_TOKEN?: string };

export const balanceRoutes = new Hono<{ Bindings: Bindings }>();
balanceRoutes.use('*', adminMiddleware());

/** The courier's tier when a run `m` started. Runs from before it was kept have none. */
const RUN_TIER = "json_extract(m.current_state, '$.tier')";

interface CheckRow {
  tier: number | null;
  skill: string;
  difficulty: number;
  bonus: number;
  tries: number;
  passed: number;
}

/** Passed checks against the odds the players had, by tier or by skill. */
function compareChecks(rows: CheckRow[], key: 'tier' | 'skill') {
  const groups = new Map<string | number, { tries: number; passed: number; expected: number }>();
  for (const row of rows) {
    const name = row[key];
    if (name === null) continue;
    const group = groups.get(name) ?? { tries: 0, passed: 0, expected: 0 };
    group.tries += row.tries;
    group.passed += row.passed;
    group.expected += (row.tries * skillCheckOdds(row.bonus, row.difficulty)) / 100;
    groups.set(name, group);
  }
  return [...groups]
    .map(([name, g]) => ({ [key]: name, tries: g.tries, passed: g.passed / g.tries, expected: g.expected / g.tries }))
    .sort((a, b) => (a[key]! < b[key]! ? -1 : 1));
}

balanceRoutes.get('/', zValidator('query', z.object({ days: z.coerce.number().int().min(1).max(90).default(30) })), async (c) => {
  const since = new Date(Date.now() - c.req.valid('query').days * 86_400_000).toISOString().slice(0, 10);
  const all = async <T>(sql: string, ...params: string[]) => (await c.env.DB.prepare(sql).bind(...params).all<T>()).results;
  const recent = <T>(sql: string) => all<T>(sql, since);

  const [points, checks, jobs, missions, reached, wealth, fights, errands, loans, contracts, money] = await Promise.all([
    all<TierPoints>('SELECT tier_number AS tier, skill_points_granted AS skill, attribute_points_granted AS attribute FROM tier_definitions'),
    recent<CheckRow>(
      `SELECT ${RUN_TIER} AS tier, r.skill, r.difficulty, r.bonus, COUNT(*) AS tries, SUM(r.done) AS passed
       FROM (SELECT mission_instance_id,
                    json_extract(event_data, '$.result.details.skill') AS skill,
                    json_extract(event_data, '$.result.details.difficulty') AS difficulty,
                    json_extract(event_data, '$.result.details.totalBonus') AS bonus,
                    json_extract(event_data, '$.result.details.checkpointCompleted') AS done,
                    json_extract(event_data, '$.result.details.cargoDamage') AS damage
             FROM mission_log
             WHERE created_at >= ? AND event_type = 'ACTION' AND json_extract(event_data, '$.action.actionType') = 'SKILL_CHECK') r
       JOIN character_missions m ON m.id = r.mission_instance_id
       WHERE r.done = 1 OR r.damage > 0 -- only the steps of a mission, not checks for fun
       GROUP BY 1, 2, 3, 4`
    ),
    recent<{ tier: number; runs: number; delivered: number; pay: number | null; cargo: number | null; perfect: number }>(
      `SELECT d.tier_requirement AS tier, COUNT(*) AS runs, SUM(${DELIVERED}) AS delivered,
              AVG(CASE WHEN ${DELIVERED} THEN m.final_pay END) AS pay,
              AVG(CASE WHEN ${DELIVERED} THEN COALESCE(m.cargo_current_condition, 100) END) AS cargo,
              SUM(${DELIVERED} AND COALESCE(m.cargo_current_condition, 100) = 100) AS perfect
       FROM character_missions m JOIN mission_definitions d ON d.id = m.mission_definition_id
       WHERE m.completed_at >= ? AND d.is_procedural = 1 GROUP BY 1 ORDER BY 1`
    ),
    recent(
      `SELECT d.name, d.tier_requirement AS tier, COUNT(*) AS runs, COUNT(DISTINCT m.character_id) AS couriers,
              SUM(${DELIVERED}) AS delivered, CAST(ROUND(AVG(CASE WHEN ${DELIVERED} THEN m.final_pay END)) AS INTEGER) AS pay
       FROM character_missions m JOIN mission_definitions d ON d.id = m.mission_definition_id
       WHERE m.completed_at >= ? AND d.is_procedural = 0 GROUP BY d.id ORDER BY runs DESC, d.name`
    ),
    // Not only the last days: how long it took everybody to get somewhere
    all<{ tier: number; couriers: number; days: number; runs: number }>(
      `WITH first AS (
         SELECT m.character_id, ${RUN_TIER} AS tier, MIN(m.accepted_at) AS at FROM character_missions m
         WHERE ${RUN_TIER} IS NOT NULL GROUP BY 1, 2)
       SELECT f.tier, COUNT(*) AS couriers, AVG(julianday(f.at) - julianday(c.created_at)) AS days,
              AVG((SELECT COUNT(*) FROM character_missions m WHERE m.character_id = f.character_id AND m.accepted_at < f.at)) AS runs
       FROM first f JOIN characters c ON c.id = f.character_id GROUP BY 1`
    ),
    all<{ tier: number; couriers: number; held: number; earned: number; spent: number }>(
      `SELECT c.current_tier AS tier, COUNT(*) AS couriers, CAST(ROUND(AVG(f.primary_currency_balance)) AS INTEGER) AS held,
              CAST(ROUND(AVG(f.total_earned_career)) AS INTEGER) AS earned, CAST(ROUND(AVG(f.total_spent_career)) AS INTEGER) AS spent
       FROM characters c JOIN character_finances f ON f.character_id = c.id
       WHERE EXISTS (SELECT 1 FROM character_missions m WHERE m.character_id = c.id) GROUP BY 1 ORDER BY 1`
    ),
    recent(
      `SELECT e.name, json_extract(i.turn_order, '$.tier') AS tier, COUNT(*) AS fights,
              SUM(i.outcome = 'VICTORY') AS won, SUM(i.outcome = 'DEFEAT') AS lost, SUM(i.outcome = 'RETREAT') AS fled,
              ROUND(AVG(i.rounds_elapsed), 1) AS rounds, CAST(ROUND(AVG(i.damage_taken_by_player)) AS INTEGER) AS healthLost
       FROM combat_instances i JOIN combat_encounters e ON e.id = i.encounter_id
       WHERE i.ended_at >= ? GROUP BY e.id, 2 ORDER BY e.difficulty_rating, e.name, 2`
    ),
    recent<{ errand: string; model: string; trips: number; trouble: number; credits: number; damage: number }>(
      `SELECT e.errand, d.model, COUNT(*) AS trips, SUM(e.damage > ${SMOOTH_DAMAGE}) AS trouble, AVG(e.credits) AS credits, AVG(e.damage) AS damage
       FROM courier_errands e JOIN courier_drones d ON d.id = e.drone_id
       WHERE e.left_at >= ? AND e.status = 'DONE' GROUP BY 1, 2 ORDER BY 1, 2`
    ),
    recent<{ lender: string; taken: number; borrowed: number; onTime: number; late: number }>(
      `SELECT lender, COUNT(*) AS taken, CAST(ROUND(AVG(borrowed)) AS INTEGER) AS borrowed,
              SUM(closed_on IS NOT NULL AND COALESCE(was_late, 0) = 0) AS onTime, SUM(closed_on IS NOT NULL AND was_late = 1) AS late
       FROM courier_loans WHERE taken_on >= ? GROUP BY 1 ORDER BY 1`
    ),
    recent<{ contract: string; signed: number; done: number; broken: number; expired: number }>(
      `SELECT contract, COUNT(*) AS signed, SUM(status = 'DONE') AS done, SUM(status = 'BROKEN') AS broken, SUM(status = 'EXPIRED') AS expired
       FROM courier_contracts WHERE signed_at >= ? GROUP BY 1 ORDER BY 1`
    ),
    recent(
      `SELECT transaction_type AS type, SUM(amount * is_income) AS income, SUM(amount * (1 - is_income)) AS spent
       FROM financial_transactions WHERE occurred_at >= ? GROUP BY 1 ORDER BY SUM(amount) DESC`
    ),
  ]);

  const tiers = TIER_XP.map((_, i) => {
    const expected = expectTier(i + 1, points);
    const job = jobs.find((j) => j.tier === expected.tier);
    const reach = reached.find((r) => r.tier === expected.tier);
    return {
      expected,
      jobs: job
        ? {
            runs: job.runs, delivered: job.delivered / job.runs, pay: job.pay === null ? null : Math.round(job.pay),
            cargo: job.cargo, perfect: job.delivered ? job.perfect / job.delivered : null,
          }
        : null,
      reached: reach ? { couriers: reach.couriers, days: reach.days, runs: reach.runs } : null,
      wealth: wealth.find((w) => w.tier === expected.tier) ?? null,
    };
  });

  return c.json({
    success: true,
    data: {
      since,
      checks: { byTier: compareChecks(checks, 'tier'), bySkill: compareChecks(checks, 'skill') },
      tiers,
      missions,
      fights,
      errands: errands.map(({ errand, model, credits, damage, ...row }) => ({
        ...row,
        name: ERRANDS[errand]?.name ?? errand,
        drone: findModel(model)?.name ?? model,
        // After the repairs it will need
        profit: Math.round(credits - (damage * (findModel(model)?.price ?? 0) * REPAIR_SHARE) / 100),
      })),
      loans: loans.map(({ lender, ...row }) => ({ ...row, name: findLender(lender)?.name ?? lender })),
      contracts: contracts.map(({ contract, ...row }) => ({ ...row, name: findContract(contract)?.name ?? contract })),
      money,
    },
  });
});
