/** Today's jobs: rows in mission_definitions, made when somebody first asks for them. */

import type { MissionDefinition } from '../../db/types';
import { MISSION_COLUMNS } from '../../db/queries';
import { jobPrefix, jobsFor, type Job } from '../../game/jobs';

export const today = () => new Date().toISOString().slice(0, 10);

const rowId = (day: string, tier: number, n: number) => `${jobPrefix(day)}t${tier}-${n}`;

/** Jobs of the courier's tier that they have not taken yet. */
export async function getDailyJobs(db: D1Database, characterId: string, tier: number): Promise<MissionDefinition[]> {
  const day = today();
  const exists = await db.prepare('SELECT 1 FROM mission_definitions WHERE id = ?').bind(rowId(day, tier, 1)).first();
  if (!exists) await db.batch([...cleanUp(db, day), ...jobsFor(day, tier).flatMap((job) => insertJob(db, job, tier))]);

  const { results } = await db
    .prepare(
      `SELECT ${MISSION_COLUMNS} FROM mission_definitions d
       WHERE is_procedural = 1 AND id >= ? AND id < ?
         AND NOT EXISTS (SELECT 1 FROM character_missions m WHERE m.mission_definition_id = d.id AND m.character_id = ?)
       ORDER BY id`
    )
    .bind(rowId(day, tier, 0), rowId(day, tier, 9), characterId)
    .all<MissionDefinition>();
  return results;
}

/** How often the courier was paid for each mission today. */
export async function getDoneToday(db: D1Database, characterId: string): Promise<Map<string, number>> {
  const { results } = await db
    .prepare(
      `SELECT mission_definition_id AS id, COUNT(*) AS n FROM character_missions
       WHERE character_id = ? AND status = 'COMPLETED' AND completed_at >= ? GROUP BY 1`
    )
    .bind(characterId, today())
    .all<{ id: string; n: number }>();
  return new Map(results.map((r) => [r.id, r.n]));
}

/** Why this courier cannot take the job, or null. */
export async function jobProblem(
  db: D1Database,
  characterId: string,
  tier: number,
  job: MissionDefinition
): Promise<{ code: string; message: string } | null> {
  if (!job.id.startsWith(`${jobPrefix(today())}t${tier}-`)) {
    return { code: 'JOB_GONE', message: 'That job is gone. There are new ones every day.' };
  }
  const taken = await db
    .prepare('SELECT 1 FROM character_missions WHERE character_id = ? AND mission_definition_id = ?')
    .bind(characterId, job.id)
    .first();
  return taken ? { code: 'JOB_TAKEN', message: 'You already took that job today.' } : null;
}

/** Old jobs that nobody took. The others stay for the records. */
function cleanUp(db: D1Database, day: string): D1PreparedStatement[] {
  const old = `SELECT d.id FROM mission_definitions d WHERE d.is_procedural = 1 AND d.id < ?
    AND NOT EXISTS (SELECT 1 FROM character_missions m WHERE m.mission_definition_id = d.id)`;
  return [
    db.prepare(`DELETE FROM mission_objectives WHERE mission_definition_id IN (${old})`).bind(jobPrefix(day)),
    db.prepare(`DELETE FROM mission_definitions WHERE id IN (${old})`).bind(jobPrefix(day)),
  ];
}

/** Two couriers can ask at once: the ids are the same, so the second changes nothing. */
function insertJob(db: D1Database, job: Job, tier: number): D1PreparedStatement[] {
  return [
    db
      .prepare(
        `INSERT OR IGNORE INTO mission_definitions
           (id, code, name, description, briefing_text, mission_type, difficulty_rating, tier_requirement, is_repeatable,
            is_procedural, source_faction_id, time_limit_minutes, cargo_type, cargo_weight_kg, distance_km, base_pay,
            xp_reward, rating_reward, reputation_rewards, item_rewards, failure_rating_penalty, failure_reputation_penalty,
            damage_penalty_per_percent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?, ?, ?, ?, ?, 0.03, ?, ?, 0.06, ?, 1)`
      )
      .bind(
        job.id, job.id.toUpperCase(), job.name, job.about, job.brief, job.type, job.difficulty, tier, job.faction,
        job.minutes, job.cargo, job.kg, job.km, job.pay, job.xp, JSON.stringify({ [job.faction]: 8 }),
        job.extra && JSON.stringify([job.extra]), JSON.stringify({ [job.faction]: -5 })
      ),
    ...job.steps.map((step, i) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO mission_objectives
             (id, mission_definition_id, sequence_order, objective_type, title, description, completion_conditions)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(`${job.id}-${i + 1}`, job.id, i + 1, step.type, step.title, step.text, JSON.stringify(step.conditions))
    ),
  ];
}
