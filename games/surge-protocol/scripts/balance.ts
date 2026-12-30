/**
 * What the game's numbers should do, without players: `npm run balance`.
 *
 * Jobs are worked out exactly (src/game/balance.ts). Fights are played with the
 * real rules by scripts/fight-bot.ts.
 */

import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DEFEAT_BILL } from '../src/api/combat/fights';
import { expectJob, expectTier, typicalCourier, type TierPoints } from '../src/game/balance';
import type { Fight } from '../src/game/combat/engine';
import { DRONES, ERRANDS, flyErrand, REPAIR_SHARE, type DroneModel } from '../src/game/drones';
import { JOBS_PER_DAY, repeatPay } from '../src/game/jobs';
import { TIER_XP } from '../src/game/progression';
import { simulate } from './fight-bot';

const FIGHTS = 400; // right to about 5 points
const TRIPS = 20_000;

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('migrations/0001_initial.sql', 'utf8'));
const points = db
  .prepare('SELECT tier_number AS tier, skill_points_granted AS skill, attribute_points_granted AS attribute FROM tier_definitions')
  .all() as unknown as TierPoints[];

const percent = (n: number) => `${Math.round(n * 100)}%`;
function table(title: string, rows: Array<Record<string, unknown>>) {
  console.log(`\n${title}`);
  console.table(rows);
}

table('Daily jobs, by tier', Array.from({ length: 10 }, (_, i) => expectTier(i + 1, points)).map((t) => ({
  tier: t.tier, 'check passes': percent(t.pass), 'no damage': percent(t.perfect), 'cargo left': `${Math.round(t.cargo)}%`,
  'pay per job': t.payPerJob, 'pay per day': t.payPerJob * JOBS_PER_DAY,
  'jobs to next tier': t.jobsToNext, days: t.jobsToNext && Math.ceil(t.jobsToNext / JOBS_PER_DAY),
})));

const missions = db
  .prepare('SELECT id, name, tier_requirement AS tier, base_pay AS pay, xp_reward AS xp, damage_penalty_per_percent AS penalty FROM mission_definitions ORDER BY tier, pay')
  .all() as Array<{ id: string; name: string; tier: number; pay: number; xp: number; penalty: number }>;
/** What ten runs on one day pay, in full runs */
const TEN_RUNS = Array.from({ length: 10 }, (_, done) => repeatPay(done)).reduce((a, b) => a + b);
table('Standing missions, which pay less each time on one day', missions.map((m) => {
  const steps = db
    .prepare('SELECT objective_type AS type, completion_conditions AS conditions FROM mission_objectives WHERE mission_definition_id = ?')
    .all(m.id) as Array<{ type: 'SKILL_CHECK'; conditions: string }>;
  const job = { pay: m.pay, steps: steps.map((s) => ({ type: s.type, conditions: JSON.parse(s.conditions) })) };
  const result = expectJob(typicalCourier(m.tier, points), job, m.penalty);
  return {
    mission: m.name, tier: m.tier, 'check passes': percent(result.pass), 'cargo left': `${Math.round(result.cargo)}%`,
    'first pay': Math.round(result.pay), xp: m.xp, 'pay for 10 a day': Math.round(result.pay * TEN_RUNS), 'xp for 10 a day': Math.round(m.xp * TEN_RUNS),
    'days to tier 10': Math.ceil((TIER_XP[9]! - TIER_XP[m.tier - 1]!) / (m.xp * TEN_RUNS)),
  };
}));

const encounters = db
  .prepare('SELECT name, difficulty_rating AS tier, cred_reward AS credits, enemy_spawn_groups AS enemies FROM combat_encounters ORDER BY 2')
  .all() as Array<{ name: string; tier: number; credits: number; enemies: string }>;
table(`Fights, played ${FIGHTS} times each`, encounters.flatMap((e) =>
  [e.tier, e.tier + 1, e.tier + 3].map((tier) => {
    const fights = simulate(typicalCourier(tier, points), JSON.parse(e.enemies), FIGHTS);
    const won = fights.filter((f) => f.outcome === 'VICTORY').length / FIGHTS;
    const mean = (value: (f: Fight) => number) => Math.round(fights.reduce((sum, f) => sum + value(f), 0) / FIGHTS);
    return {
      fight: e.name, 'opens at': e.tier, tier, won: percent(won), 'health lost': mean((f) => f.damageTaken), rounds: mean((f) => f.round),
      'pay on average': Math.round(won * e.credits - (1 - won) * DEFEAT_BILL),
    };
  })
));

table('Drone errands, no Hacking, clear skies', Object.values(ERRANDS).flatMap((errand) => errand.models.map((code) => {
  const model: DroneModel = DRONES[code];
  const trips = Array.from({ length: TRIPS }, () => flyErrand(errand, model, 0));
  const net = trips.reduce((sum, t) => sum + t.credits - (t.damage * model.price * REPAIR_SHARE) / 100, 0) / TRIPS;
  return {
    errand: errand.name, drone: model.name, hours: errand.hours, 'profit per trip': Math.round(net),
    'per hour': Math.round(net / errand.hours), 'trips to pay for it': net > 0 ? Math.ceil(model.price / net) : 'never',
  };
})));
