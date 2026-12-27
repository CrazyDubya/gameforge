/**
 * Surge Protocol - Training and tracks
 *
 * Every write checks its own conditions in SQL, so two requests at once cannot
 * spend the same point.
 */

import { nanoid } from 'nanoid';
import { getTrackBonuses } from '../../db';
import { TRACK_ABILITIES } from '../../game/combat/abilities';
import {
  ATTRIBUTE_USES, HEALTH_PER_ENDURANCE, skillCap, SPECIALIZATION_TIER, TIER_XP, TRACK_TIER,
} from '../../game/progression';

export class ProgressionError extends Error {
  constructor(public code: string, message: string, public status: 400 | 403 | 404 | 409 = 400) {
    super(message);
  }
}

/**
 * Points left, as SQL. A new courier starts with one skill level (createCharacter),
 * which is the 1 here. `c` must be the character's row in characters.
 */
const SKILL_POINTS = `(1
  + (SELECT COALESCE(SUM(skill_points_granted), 0) FROM tier_definitions WHERE tier_number <= c.current_tier)
  - (SELECT COALESCE(SUM(current_level), 0) FROM character_skills WHERE character_id = c.id))`;
const ATTRIBUTE_POINTS = `(
  (SELECT COALESCE(SUM(attribute_points_granted), 0) FROM tier_definitions WHERE tier_number <= c.current_tier)
  - (SELECT COALESCE(SUM(times_increased), 0) FROM character_attributes WHERE character_id = c.id))`;

async function load(db: D1Database, characterId: string) {
  const row = await db
    .prepare(
      `SELECT c.current_tier AS tier, c.lifetime_xp AS xp, c.track_id, c.specialization_id,
              MAX(0, ${SKILL_POINTS}) AS skill_points, MAX(0, ${ATTRIBUTE_POINTS}) AS attribute_points
       FROM characters c WHERE c.id = ?`
    )
    .bind(characterId)
    .first<{
      tier: number; xp: number; track_id: string | null; specialization_id: string | null;
      skill_points: number; attribute_points: number;
    }>();
  if (!row) throw new ProgressionError('NOT_FOUND', 'Character not found', 404);
  return row;
}

interface PathRow {
  id: string;
  code: string;
  name: string;
  tagline: string | null;
  description: string | null;
  skill_bonuses: string | null;
}

const loadSkills = (db: D1Database, characterId: string) =>
  db
    .prepare(
      `SELECT sd.code, sd.name, sd.description, sd.max_level, sd.governing_attribute_id AS attribute_id,
              ad.name AS attribute, COALESCE(cs.current_level, 0) AS level
       FROM skill_definitions sd
       LEFT JOIN attribute_definitions ad ON ad.id = sd.governing_attribute_id
       LEFT JOIN character_skills cs ON cs.skill_id = sd.id AND cs.character_id = ?
       ORDER BY sd.name`
    )
    .bind(characterId)
    .all<{
      code: string; name: string; description: string | null; max_level: number;
      attribute_id: string | null; attribute: string | null; level: number;
    }>()
    .then(({ results }) => results);

const loadAttributes = (db: D1Database, characterId: string) =>
  db
    .prepare(
      `SELECT ad.id, ad.code, ad.name, ad.description, ad.max_value, ca.current_value AS value
       FROM character_attributes ca JOIN attribute_definitions ad ON ad.id = ca.attribute_id
       WHERE ca.character_id = ? ORDER BY ad.display_order`
    )
    .bind(characterId)
    .all<{ id: string; code: string; name: string; description: string | null; max_value: number; value: number }>()
    .then(({ results }) => results);

/** What raising an attribute helps with. Nothing uses some of them yet. */
const usesOf = (attribute: { id: string; code: string }, skills: Awaited<ReturnType<typeof loadSkills>>) => [
  ...(ATTRIBUTE_USES[attribute.code] ? [ATTRIBUTE_USES[attribute.code]!] : []),
  ...skills.filter((s) => s.attribute_id === attribute.id).map((s) => s.name),
];

export async function getProgression(db: D1Database, characterId: string) {
  const [me, skills, attributes, bonuses, tiers, tracks, specializations] = await Promise.all([
    load(db, characterId),
    loadSkills(db, characterId),
    loadAttributes(db, characterId),
    getTrackBonuses(db, characterId),
    db
      .prepare(
        `SELECT tier_number AS tier, name, skill_points_granted AS skillPoints, attribute_points_granted AS attributePoints
         FROM tier_definitions ORDER BY tier_number`
      )
      .all<{ tier: number; name: string; skillPoints: number; attributePoints: number }>(),
    db.prepare('SELECT * FROM tracks ORDER BY name').all<PathRow>(),
    db.prepare('SELECT * FROM specializations ORDER BY name').all<PathRow & { track_id: string }>(),
  ]);

  const describePath = (path: PathRow) => ({
    id: path.id,
    name: path.name,
    tagline: path.tagline,
    description: path.description,
    bonuses: Object.entries(JSON.parse(path.skill_bonuses ?? '{}') as Record<string, number>).map(([code, amount]) => ({
      skill: skills.find((s) => s.code === code)?.name ?? code,
      amount,
    })),
  });

  return {
    tier: me.tier,
    tierName: tiers.results.find((t) => t.tier === me.tier)?.name ?? null,
    xp: { total: me.xp, tierStart: TIER_XP[me.tier - 1] ?? 0, next: TIER_XP[me.tier] ?? null },
    nextTier: tiers.results.find((t) => t.tier === me.tier + 1) ?? null,
    points: { skill: me.skill_points, attribute: me.attribute_points },
    skills: skills.map((s) => ({
      code: s.code,
      name: s.name,
      description: s.description,
      attribute: s.attribute,
      level: s.level,
      bonus: bonuses[s.code] ?? 0,
      cap: skillCap(me.tier, s.max_level),
      maxLevel: s.max_level,
    })),
    attributes: attributes.map((a) => ({
      code: a.code,
      name: a.name,
      description: a.description,
      value: a.value,
      max: a.max_value,
      uses: usesOf(a, skills),
    })),
    trackTier: TRACK_TIER,
    specializationTier: SPECIALIZATION_TIER,
    trackId: me.track_id,
    specializationId: me.specialization_id,
    tracks: tracks.results.map((t) => ({
      ...describePath(t),
      ability: TRACK_ABILITIES[t.id] ?? null,
      specializations: specializations.results.filter((s) => s.track_id === t.id).map(describePath),
    })),
  };
}

export async function trainSkill(db: D1Database, characterId: string, code: string): Promise<void> {
  const cap = "(SELECT MIN(c.current_tier, sd.max_level) FROM characters c, skill_definitions sd WHERE c.id = character_skills.character_id AND sd.id = character_skills.skill_id)";
  const { meta } = await db
    .prepare(
      `INSERT INTO character_skills (id, character_id, skill_id, current_level)
       SELECT ?, c.id, sd.id, 1 FROM characters c, skill_definitions sd
       WHERE c.id = ? AND sd.code = ? AND ${SKILL_POINTS} > 0
       ON CONFLICT(character_id, skill_id) DO UPDATE
         SET current_level = current_level + 1, updated_at = datetime('now')
         WHERE current_level < ${cap}`
    )
    .bind(nanoid(), characterId, code)
    .run();
  if (meta.changes > 0) return;

  const skill = (await loadSkills(db, characterId)).find((s) => s.code === code);
  if (!skill) throw new ProgressionError('NOT_FOUND', 'There is no such skill', 404);
  const me = await load(db, characterId);
  if (me.skill_points < 1) throw new ProgressionError('NO_POINTS', 'You have no skill points left');
  throw new ProgressionError('AT_LIMIT', skill.level >= skill.max_level ? 'You have mastered this' : `Needs Tier ${skill.level + 1}`);
}

export async function trainAttribute(db: D1Database, characterId: string, code: string): Promise<void> {
  const attribute = (await loadAttributes(db, characterId)).find((a) => a.code === code);
  if (!attribute) throw new ProgressionError('NOT_FOUND', 'There is no such attribute', 404);
  if (usesOf(attribute, await loadSkills(db, characterId)).length === 0) {
    throw new ProgressionError('NO_USE', `Nothing uses ${attribute.name} yet`);
  }
  const health = code === 'END' ? HEALTH_PER_ENDURANCE : 0;
  const [trained] = await db.batch([
    db
      .prepare(
        `UPDATE character_attributes
         SET base_value = base_value + 1, current_value = current_value + 1,
             times_increased = times_increased + 1, updated_at = datetime('now')
         WHERE character_id = ? AND attribute_id = ? AND current_value < ?
           AND (SELECT ${ATTRIBUTE_POINTS} FROM characters c WHERE c.id = character_attributes.character_id) > 0`
      )
      .bind(characterId, attribute.id, attribute.max_value),
    db
      .prepare(
        `UPDATE characters SET max_health = max_health + ?, current_health = current_health + ?
         WHERE id = ? AND changes() = 1`
      )
      .bind(health, health, characterId),
  ]);
  if (trained!.meta.changes > 0) return;
  if (attribute.value >= attribute.max_value) throw new ProgressionError('AT_LIMIT', `${attribute.name} is at its limit`);
  throw new ProgressionError('NO_POINTS', 'You have no attribute points left');
}

export async function chooseTrack(db: D1Database, characterId: string, trackId: string): Promise<void> {
  const { meta } = await db
    .prepare(
      `UPDATE characters SET track_id = ?, updated_at = datetime('now')
       WHERE id = ? AND track_id IS NULL AND current_tier >= ? AND EXISTS (SELECT 1 FROM tracks WHERE id = ?)`
    )
    .bind(trackId, characterId, TRACK_TIER, trackId)
    .run();
  if (meta.changes > 0) return;
  const me = await load(db, characterId);
  if (me.track_id) throw new ProgressionError('ALREADY_CHOSEN', 'You already chose a track', 409);
  if (me.tier < TRACK_TIER) throw new ProgressionError('TIER_REQUIREMENT', `Needs Tier ${TRACK_TIER}`, 403);
  throw new ProgressionError('NOT_FOUND', 'There is no such track', 404);
}

export async function chooseSpecialization(db: D1Database, characterId: string, specializationId: string): Promise<void> {
  const { meta } = await db
    .prepare(
      `UPDATE characters SET specialization_id = ?, updated_at = datetime('now')
       WHERE id = ? AND specialization_id IS NULL AND current_tier >= ?
         AND track_id = (SELECT track_id FROM specializations WHERE id = ?)`
    )
    .bind(specializationId, characterId, SPECIALIZATION_TIER, specializationId)
    .run();
  if (meta.changes > 0) return;
  const me = await load(db, characterId);
  if (me.specialization_id) throw new ProgressionError('ALREADY_CHOSEN', 'You already chose a specialization', 409);
  if (me.tier < SPECIALIZATION_TIER) throw new ProgressionError('TIER_REQUIREMENT', `Needs Tier ${SPECIALIZATION_TIER}`, 403);
  throw new ProgressionError('NOT_FOUND', 'That is not a specialization of your track', 404);
}
