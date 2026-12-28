/**
 * Surge Protocol - Mission checkpoints
 *
 * A checkpoint is one step of a mission run, copied from mission_objectives
 * when the run starts. Steps are done in order; optional ones can be skipped.
 */

import { getSkillCheckData } from '../../db';
import { getWingman } from '../drones/wingman';
import { skillCheckOdds } from '../../game/mechanics/skillCheck';
import { isWeather, WEATHER, type WeatherCode } from '../../game/weather';

export interface Checkpoint {
  id: string;
  mission_instance_id: string;
  sequence_order: number;
  checkpoint_type: string;
  title: string | null;
  description: string | null;
  checkpoint_data: string | null;
  is_optional: number;
  is_completed: number;
  completed_at: string | null;
}

export function parseCheckpointData(checkpoint: Checkpoint): Record<string, unknown> {
  try {
    return JSON.parse(checkpoint.checkpoint_data ?? '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function getCheckpoints(db: D1Database, instanceId: string): Promise<Checkpoint[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM mission_checkpoints
       WHERE mission_instance_id = ?
       ORDER BY sequence_order ASC`
    )
    .bind(instanceId)
    .all<Checkpoint>();
  return results;
}

/** Steps the player may do now: everything up to the first unfinished required one. */
function reachable(checkpoints: Checkpoint[]): Checkpoint[] {
  const open = checkpoints.filter((cp) => !cp.is_completed);
  const required = open.findIndex((cp) => !cp.is_optional);
  return required === -1 ? open : open.slice(0, required + 1);
}

/** Find a step of this type the player may do now, matching one of the targets if given. */
export async function findReachableCheckpoint(
  db: D1Database,
  instanceId: string,
  type: string,
  targets?: string[]
): Promise<Checkpoint | undefined> {
  return reachable(await getCheckpoints(db, instanceId)).find(
    (cp) =>
      cp.checkpoint_type === type &&
      (!targets ||
        Object.values(parseCheckpointData(cp)).some((v) => targets.includes(v as string)))
  );
}

/** Complete a matching step if there is one. Returns whether it did. */
export async function completeCheckpoint(
  db: D1Database,
  instanceId: string,
  type: string,
  targets?: string[]
): Promise<boolean> {
  const checkpoint = await findReachableCheckpoint(db, instanceId, type, targets);
  if (!checkpoint) return false;

  await db
    .prepare("UPDATE mission_checkpoints SET is_completed = 1, completed_at = datetime('now') WHERE id = ?")
    .bind(checkpoint.id)
    .run();
  return true;
}

/** The weather a run started in. It stays the same until the run ends. */
export async function getRunWeather(db: D1Database, instanceId: string): Promise<WeatherCode> {
  const row = await db
    .prepare("SELECT json_extract(current_state, '$.weather') AS code FROM character_missions WHERE id = ?")
    .bind(instanceId)
    .first<{ code: string | null }>();
  return isWeather(row?.code) ? row.code : 'CLEAR';
}

/** Difficulty of a step's skill check in this weather. */
export const checkDifficulty = (data: Record<string, unknown>, weather: WeatherCode): number =>
  Number(data.difficulty) + (WEATHER[weather].checks[String(data.skill)] ?? 0);

/** Checkpoints for the client, with the odds of each unfinished skill check. */
export async function describeCheckpoints(
  db: D1Database,
  instanceId: string,
  characterId: string
) {
  const [wingman, weather] = await Promise.all([getWingman(db, characterId), getRunWeather(db, instanceId)]);
  return Promise.all(
    (await getCheckpoints(db, instanceId)).map(async (cp) => {
      const data = parseCheckpointData(cp);
      let successChance: number | null = null;

      if (cp.checkpoint_type === 'SKILL_CHECK' && !cp.is_completed) {
        const check = await getSkillCheckData(db, characterId, String(data.skill));
        if (check) {
          successChance = skillCheckOdds(check.totalBonus + (wingman?.model.skills?.[check.skillCode] ?? 0), checkDifficulty(data, weather));
        }
      }
      return { ...cp, checkpoint_data: data, success_chance: successChance };
    })
  );
}
