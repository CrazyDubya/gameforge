/**
 * Surge Protocol - Achievement progress, rewards, titles and rankings
 *
 * Progress is counted when asked (src/game/achievements.ts). The only rows
 * written are claims (character_achievements) and the chosen title.
 */

import { nanoid } from 'nanoid';
import { xpStatement } from '../../db';
import { ledgerStatement } from '../../db/money';
import { RANKINGS, STATS } from '../../game/achievements';

export class AchievementError extends Error {
  constructor(public code: string, message: string, public status: 400 | 404 | 409 = 400) {
    super(message);
  }
}

const RANKING_SIZE = 10;

function statSql(stat: string): string {
  const sql = STATS[stat];
  if (!sql) throw new Error(`Unknown achievement stat: ${stat}`);
  return sql;
}

interface DefinitionRow {
  id: string;
  code: string;
  name: string;
  description: string;
  category: string;
  counter_type: string;
  counter_target: number;
  points: number;
  xp_reward: number;
  credit_reward: number;
  title_reward: string | null;
}

export async function getAchievements(db: D1Database, characterId: string) {
  const [stats, rows, title] = await Promise.all([
    db
      .prepare(`SELECT ${Object.entries(STATS).map(([name, sql]) => `${sql} AS ${name}`).join(', ')} FROM characters c WHERE c.id = ?`)
      .bind(characterId)
      .first<Record<string, number>>(),
    db
      .prepare(
        `SELECT d.*, a.unlocked_at AS claimed_at FROM achievement_definitions d
         LEFT JOIN character_achievements a ON a.achievement_id = d.id AND a.character_id = ?
         ORDER BY d.rowid`
      )
      .bind(characterId)
      .all<DefinitionRow & { claimed_at: string | null }>(),
    db
      .prepare(
        `SELECT d.code, d.title_reward AS text FROM character_titles t
         JOIN achievement_definitions d ON d.id = t.achievement_id WHERE t.character_id = ?`
      )
      .bind(characterId)
      .first<{ code: string; text: string }>(),
  ]);
  if (!stats) throw new AchievementError('NOT_FOUND', 'Character not found', 404);

  return {
    points: {
      earned: stats.ACHIEVEMENT_POINTS ?? 0,
      total: rows.results.reduce((sum, d) => sum + d.points, 0),
    },
    title,
    achievements: rows.results.map((d) => {
      const value = stats[d.counter_type] ?? 0;
      return {
        code: d.code,
        name: d.name,
        description: d.description,
        category: d.category,
        // What was claimed stays reached, even if the number can fall (standing)
        value: d.claimed_at ? d.counter_target : Math.min(value, d.counter_target),
        target: d.counter_target,
        points: d.points,
        xp: d.xp_reward,
        credits: d.credit_reward,
        title: d.title_reward,
        claimedAt: d.claimed_at,
        ready: !d.claimed_at && value >= d.counter_target,
      };
    }),
  };
}

export async function claim(db: D1Database, characterId: string, code: string): Promise<void> {
  const definition = await db
    .prepare('SELECT * FROM achievement_definitions WHERE code = ?').bind(code).first<DefinitionRow>();
  if (!definition) throw new AchievementError('NOT_FOUND', 'There is no such achievement', 404);

  const id = nanoid();
  const now = new Date().toISOString();
  const { counter_target: target, xp_reward: xp, credit_reward: credits } = definition;
  // The rest only counts if this request made the claim
  const mine = { sql: 'EXISTS (SELECT 1 FROM character_achievements WHERE id = ?)', params: [id] };

  const [claimed] = await db.batch([
    db
      .prepare(
        `INSERT INTO character_achievements
           (id, character_id, achievement_id, status, unlocked_at, current_counter, target_counter, percent_complete,
            rewards_claimed, rewards_claimed_at)
         SELECT ?, c.id, ?, 'UNLOCKED', ?, ?, ?, 100, 1, ? FROM characters c
         WHERE c.id = ? AND ${statSql(definition.counter_type)} >= ?
         ON CONFLICT(character_id, achievement_id) DO NOTHING`
      )
      .bind(id, definition.id, now, target, target, now, characterId, target),
    xpStatement(db, characterId, xp, mine),
    ...(credits > 0
      ? [
          db
            .prepare(
              `INSERT INTO character_finances (id, character_id, primary_currency_balance, total_earned_career)
               SELECT ?, ?, ?, ? WHERE ${mine.sql}
               ON CONFLICT(character_id) DO UPDATE SET
                 primary_currency_balance = primary_currency_balance + excluded.primary_currency_balance,
                 total_earned_career = total_earned_career + excluded.total_earned_career,
                 updated_at = datetime('now')`
            )
            .bind(nanoid(), characterId, credits, credits, ...mine.params),
          ledgerStatement(db, {
            characterId, type: 'MISSION_REWARD', change: credits, description: `Achievement: ${definition.name}`,
          }, mine),
        ]
      : []),
  ]);
  if (claimed!.meta.changes > 0) return;

  const existing = await db
    .prepare('SELECT 1 FROM character_achievements WHERE character_id = ? AND achievement_id = ?')
    .bind(characterId, definition.id)
    .first();
  if (existing) throw new AchievementError('ALREADY_CLAIMED', 'You already have this one', 409);
  throw new AchievementError('NOT_REACHED', 'You are not there yet');
}

export async function chooseTitle(db: D1Database, characterId: string, code: string | null): Promise<void> {
  if (code === null) {
    await db.prepare('DELETE FROM character_titles WHERE character_id = ?').bind(characterId).run();
    return;
  }
  const { meta } = await db
    .prepare(
      `INSERT INTO character_titles (character_id, achievement_id)
       SELECT a.character_id, d.id FROM character_achievements a
       JOIN achievement_definitions d ON d.id = a.achievement_id
       WHERE a.character_id = ? AND d.code = ? AND d.title_reward IS NOT NULL
       ON CONFLICT(character_id) DO UPDATE SET achievement_id = excluded.achievement_id`
    )
    .bind(characterId, code)
    .run();
  if (meta.changes === 0) throw new AchievementError('NOT_EARNED', 'You have not earned that title');
}

export async function getRankings(db: D1Database, characterId: string) {
  return Promise.all(
    RANKINGS.map(async ({ stat, name }) => {
      const { results } = await db
        .prepare(
          `WITH scores AS (SELECT c.id, c.handle, c.current_tier AS tier, ${statSql(stat)} AS score FROM characters c),
                ranked AS (SELECT *, RANK() OVER (ORDER BY score DESC) AS rank FROM scores WHERE score > 0)
           SELECT r.rank, r.handle, r.tier, r.score, r.id = ? AS isMe, d.title_reward AS title FROM ranked r
           LEFT JOIN character_titles t ON t.character_id = r.id
           LEFT JOIN achievement_definitions d ON d.id = t.achievement_id
           WHERE r.id = ? OR r.id IN (SELECT id FROM ranked ORDER BY rank, handle LIMIT ${RANKING_SIZE})
           ORDER BY r.rank, r.handle`
        )
        .bind(characterId, characterId)
        .all<{ rank: number; handle: string | null; tier: number; score: number; isMe: number; title: string | null }>();
      return { stat, name, entries: results.map((r) => ({ ...r, isMe: r.isMe === 1 })) };
    })
  );
}
