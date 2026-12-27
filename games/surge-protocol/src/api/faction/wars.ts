/**
 * Surge Protocol - Faction wars
 *
 * Two factions fight over three districts. Points come from operations players
 * run, from missions done for either faction, and slowly from the factions' own
 * forces. A war ends at its victory score or when its time is up; the winning
 * side's contributors are paid and the next war starts.
 *
 * There is no scheduled job: every read or write first brings the wars up to
 * date (refreshWars). All writes are safe to run twice at the same time.
 */

import { nanoid } from 'nanoid';
import { getSkillCheckData, reputationStatement } from '../../db';
import { ledgerStatement } from '../../db/money';
import { JOIN_REPUTATION, tierSql } from '../../game/factions';
import { rollSkillCheck, skillCheckOdds } from '../../game/mechanics/skillCheck';
import type { WarFeedMessage } from '../../realtime/war';

// =============================================================================
// RULES
// =============================================================================

export const OPERATIONS = {
  SUPPLY: {
    name: 'Fund supplies',
    description: 'Pay for fuel, bandages and bribes. It always works.',
    points: 20,
    cost: 100,
    skill: null,
    difficulty: 0,
  },
  INTEL: {
    name: 'Scout the district',
    description: 'Count their people and note the doors they use.',
    points: 25,
    cost: 0,
    skill: 'OBSERVATION',
    difficulty: 5,
  },
  BLOCKADE: {
    name: 'Run the blockade',
    description: 'Get a van of supplies past the other side.',
    points: 30,
    cost: 0,
    skill: 'DRIVING',
    difficulty: 6,
  },
  SABOTAGE: {
    name: 'Cut their network',
    description: 'Lock them out of their own cameras and doors.',
    points: 40,
    cost: 0,
    skill: 'HACKING',
    difficulty: 7,
  },
} as const;

export type OperationType = keyof typeof OPERATIONS;
type ContributionType = OperationType | 'MISSION';

/** One operation per character in this time, whatever its result. */
export const COOLDOWN_MINUTES = 5;
const OWN_REPUTATION = 2;
const ENEMY_REPUTATION = -1;

const ACTIVE_WARS = 2;
const WAR_DAYS = 7;
const DISTRICTS_PER_WAR = 3;

/** Spoils for the winning side. Below the 5 per point that supplies cost. */
export const CREDITS_PER_POINT = 2;
export const VICTORY_REPUTATION = 5;

const HOUR = 3_600_000;

/** Points a faction scores each hour without any player. */
const forcesPerHour = (militaryPower: number) => Math.round(militaryPower / 20);

/** Points a finished mission is worth to the faction that gave it out. */
export const missionPoints = (tier: number) => 10 + 10 * tier;

// =============================================================================
// ROWS
// =============================================================================

type Side = 'attacker' | 'defender';

interface WarRow {
  id: string;
  name: string | null;
  briefing: string | null;
  status: 'ACTIVE' | 'CONCLUDED';
  attacker_faction_id: string;
  defender_faction_id: string;
  attacker_score: number;
  defender_score: number;
  victory_score: number;
  winner_faction_id: string | null;
  started_at: string;
  last_tick_at: string | null;
  ends_at: string | null;
  ended_at: string | null;
  attacker_name: string;
  attacker_color: string | null;
  attacker_power: number;
  defender_name: string;
  defender_color: string | null;
  defender_power: number;
}

interface ObjectiveRow {
  id: string;
  war_id: string;
  region_id: string | null;
  region_name: string | null;
  region_description: string | null;
  target_points: number;
  bonus_points: number;
  attacker_points: number;
  defender_points: number;
  captured_by_faction_id: string | null;
  captured_at: string | null;
}

const selectWars = (extraColumns = '') => `
  SELECT w.*, ${extraColumns} a.name AS attacker_name, a.colors_primary AS attacker_color, a.military_power AS attacker_power,
         d.name AS defender_name, d.colors_primary AS defender_color, d.military_power AS defender_power
  FROM faction_wars w
  JOIN factions a ON a.id = w.attacker_faction_id
  JOIN factions d ON d.id = w.defender_faction_id`;

async function getActiveWarRows(db: D1Database): Promise<WarRow[]> {
  const { results } = await db
    .prepare(`${selectWars()} WHERE w.status = 'ACTIVE' ORDER BY w.started_at, w.id`)
    .all<WarRow>();
  return results;
}

// =============================================================================
// KEEPING WARS UP TO DATE
// =============================================================================

/** SQLite's datetime('now') has no zone; it is UTC. */
function toTime(value: string): number {
  return Date.parse(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
}

/** Add the hours the factions' own forces have fought since the last look. */
async function tick(db: D1Database, war: WarRow, now: number): Promise<void> {
  const last = war.last_tick_at ?? war.started_at;
  const until = Math.min(now, war.ends_at ? toTime(war.ends_at) : now);
  const hours = Math.floor((until - toTime(last)) / HOUR);
  if (hours < 1) return;

  await db
    .prepare(
      `UPDATE faction_wars
       SET attacker_score = attacker_score + ?, defender_score = defender_score + ?,
           last_tick_at = ?, updated_at = datetime('now')
       WHERE id = ? AND status = 'ACTIVE' AND COALESCE(last_tick_at, started_at) = ?`
    )
    .bind(
      hours * forcesPerHour(war.attacker_power),
      hours * forcesPerHour(war.defender_power),
      new Date(toTime(last) + hours * HOUR).toISOString(),
      war.id,
      last
    )
    .run();
}

/**
 * End a war if it is decided, and pay the winners. The first statement claims
 * the war by writing settlement_id; the payouts only match that id, so however
 * many requests get here, contributors are paid once.
 */
async function settle(db: D1Database, warId: string, now: string): Promise<void> {
  const settlement = nanoid();
  const winners = `
    SELECT c.character_id, SUM(c.points) AS points
    FROM war_contributions c
    JOIN faction_wars w ON w.id = c.war_id AND w.winner_faction_id = c.faction_id
    WHERE w.id = ? AND w.settlement_id = ?
    GROUP BY c.character_id HAVING SUM(c.points) > 0`;
  const reputation = `MIN(100, current_value + ${VICTORY_REPUTATION})`;

  await db.batch([
    db
      .prepare(
        `UPDATE faction_wars
         SET status = 'CONCLUDED', ended_at = ?, settlement_id = ?, updated_at = datetime('now'),
             winner_faction_id = CASE
               WHEN attacker_score > defender_score THEN attacker_faction_id
               WHEN defender_score > attacker_score THEN defender_faction_id END
         WHERE id = ? AND status = 'ACTIVE'
           AND (attacker_score >= victory_score OR defender_score >= victory_score
                OR datetime(ends_at) <= datetime(?))`
      )
      .bind(now, settlement, warId, now),
    db
      .prepare(
        `UPDATE character_finances
         SET primary_currency_balance = primary_currency_balance + win.points * ${CREDITS_PER_POINT},
             total_earned_career = total_earned_career + win.points * ${CREDITS_PER_POINT},
             updated_at = datetime('now')
         FROM (${winners}) AS win
         WHERE character_finances.character_id = win.character_id`
      )
      .bind(warId, settlement),
    db
      .prepare(
        `INSERT INTO financial_transactions
           (id, character_id, transaction_type, amount, is_income, balance_after, description)
         SELECT ? || '-' || win.character_id, win.character_id, 'MISSION_REWARD', win.points * ${CREDITS_PER_POINT}, 1,
                f.primary_currency_balance, 'War spoils: ' || (SELECT name FROM faction_wars WHERE id = ?)
         FROM (${winners}) AS win JOIN character_finances f ON f.character_id = win.character_id`
      )
      .bind(settlement, warId, warId, settlement),
    db
      .prepare(
        `UPDATE character_reputations
         SET current_value = ${reputation}, displayed_value = ${reputation},
             current_tier = ${tierSql(reputation)}, peak_value = MAX(peak_value, ${reputation}),
             total_gained = total_gained + ${VICTORY_REPUTATION}, last_change = datetime('now')
         FROM (${winners}) AS win
         WHERE character_reputations.character_id = win.character_id
           AND faction_id = (SELECT winner_faction_id FROM faction_wars WHERE id = ?)`
      )
      .bind(warId, settlement, warId),
  ]);
}

/** Start wars between rivals until enough are running. */
async function startWars(db: D1Database, active: WarRow[], now: string): Promise<void> {
  const [{ results: factions }, { results: history }, { results: districts }] = await Promise.all([
    db
      .prepare(
        `SELECT id, name, short_name, enemy_factions, military_power,
                EXISTS (SELECT 1 FROM mission_definitions WHERE source_faction_id = factions.id) AS has_jobs
         FROM factions ORDER BY id`
      )
      .all<{
        id: string; name: string; short_name: string | null; enemy_factions: string | null;
        military_power: number; has_jobs: number;
      }>(),
    db
      .prepare('SELECT attacker_faction_id, defender_faction_id, started_at FROM faction_wars ORDER BY started_at, id')
      .all<{ attacker_faction_id: string; defender_faction_id: string; started_at: string }>(),
    db
      .prepare(
        `SELECT id, name, controlling_faction_id FROM regions
         WHERE id NOT IN (
           SELECT o.region_id FROM war_objectives o JOIN faction_wars w ON w.id = o.war_id
           WHERE w.status = 'ACTIVE' AND o.region_id IS NOT NULL)
         ORDER BY id`
      )
      .all<{ id: string; name: string; controlling_faction_id: string | null }>(),
  ]);

  // The war number makes the ID, so two requests doing this at once pick the same one
  const number = history.length + 1;
  const key = (a: string, b: string) => [a, b].sort().join(' ');
  const lastFought = new Map(history.map((w, i) => [key(w.attacker_faction_id, w.defender_faction_id), i]));
  const fighting = new Set(active.flatMap((w) => [w.attacker_faction_id, w.defender_faction_id]));
  const byId = new Map(factions.map((f) => [f.id, f]));

  // Someone has to be able to earn standing with a side, or nobody could take part
  const pairs = factions
    .flatMap((f) =>
      (JSON.parse(f.enemy_factions ?? '[]') as string[]).map((enemy) => [f, byId.get(enemy)] as const)
    )
    .filter(([f, enemy]) => enemy && f.id < enemy.id && (f.has_jobs || enemy.has_jobs))
    .filter(([f, enemy]) => !fighting.has(f.id) && !fighting.has(enemy!.id))
    .sort(([a, b], [c, d]) => (lastFought.get(key(a.id, b!.id)) ?? -1) - (lastFought.get(key(c.id, d!.id)) ?? -1));
  const pair = pairs[0];
  if (!pair || districts.length === 0) return;

  // The weaker faction has something to prove
  const [attacker, defender] = [pair[0], pair[1]!].sort((a, b) => a.military_power - b.military_power) as [
    (typeof factions)[0],
    (typeof factions)[0],
  ];
  const wanted = (d: { controlling_faction_id: string | null }) =>
    d.controlling_faction_id === defender.id ? 0 : d.controlling_faction_id === attacker.id ? 1 : 2;
  const targets = [...districts].sort((a, b) => wanted(a) - wanted(b)).slice(0, DISTRICTS_PER_WAR);

  const id = `war-${number}`;
  await db.batch([
    db
      .prepare(
        `INSERT OR IGNORE INTO faction_wars
           (id, attacker_faction_id, defender_faction_id, status, name, briefing, started_at, last_tick_at, ends_at)
         SELECT ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?
         WHERE (SELECT COUNT(*) FROM faction_wars WHERE status = 'ACTIVE') < ${ACTIVE_WARS}`
      )
      .bind(
        id,
        attacker.id,
        defender.id,
        `The ${targets[0]!.name.replace(/^The /, '')} War`,
        `${attacker.name} is moving on ${targets[0]!.name}. ${defender.name} is not leaving.`,
        now,
        now,
        new Date(Date.parse(now) + WAR_DAYS * 24 * HOUR).toISOString()
      ),
    ...targets.map((district, i) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO war_objectives (id, war_id, sequence_order, region_id)
           SELECT ?, id, ?, ? FROM faction_wars WHERE id = ?`
        )
        .bind(`${id}-${i + 1}`, i + 1, district.id, id)
    ),
  ]);
}

/** Bring every war up to date and return the active ones. */
export async function refreshWars(db: D1Database): Promise<WarRow[]> {
  const now = new Date();
  for (const war of await getActiveWarRows(db)) {
    await tick(db, war, now.getTime());
  }
  let wars = await getActiveWarRows(db);

  const decided = wars.filter(
    (w) =>
      Math.max(w.attacker_score, w.defender_score) >= w.victory_score ||
      (w.ends_at !== null && toTime(w.ends_at) <= now.getTime())
  );
  for (const war of decided) await settle(db, war.id, now.toISOString());
  if (decided.length > 0) wars = await getActiveWarRows(db);

  for (let missing = ACTIVE_WARS - wars.length; missing > 0; missing--) {
    await startWars(db, wars, now.toISOString());
    wars = await getActiveWarRows(db);
  }
  return wars;
}

// =============================================================================
// TAKING PART
// =============================================================================

interface Allegiance {
  side: Side | null;
  /** Why the character cannot fight in this war */
  reason: string | null;
}

/** Members fight for their faction; others for the side that trusts them more. */
function chooseSide(war: WarRow, standings: Map<string, { value: number; isMember: boolean }>): Allegiance {
  const attacker = standings.get(war.attacker_faction_id) ?? { value: 0, isMember: false };
  const defender = standings.get(war.defender_faction_id) ?? { value: 0, isMember: false };

  if (attacker.isMember !== defender.isMember) {
    return { side: attacker.isMember ? 'attacker' : 'defender', reason: null };
  }
  if (Math.max(attacker.value, defender.value) < JOIN_REPUTATION) {
    return {
      side: null,
      reason: `Neither side trusts you yet. Reach ${JOIN_REPUTATION} standing with one by doing its jobs.`,
    };
  }
  if (attacker.value === defender.value) {
    return { side: null, reason: 'Both sides trust you equally. Do a job for one to pick a side.' };
  }
  return { side: attacker.value > defender.value ? 'attacker' : 'defender', reason: null };
}

async function getStandings(db: D1Database, characterId: string) {
  const { results } = await db
    .prepare('SELECT faction_id, current_value, is_member FROM character_reputations WHERE character_id = ?')
    .bind(characterId)
    .all<{ faction_id: string; current_value: number; is_member: number }>();
  return new Map(results.map((r) => [r.faction_id, { value: r.current_value, isMember: r.is_member === 1 }]));
}

interface Contribution {
  warId: string;
  characterId: string;
  factionId: string;
  enemyId: string;
  side: Side;
  objectiveId: string | null;
  type: ContributionType;
  points: number;
  cost: number;
}

/**
 * Record a contribution and everything it changes, in one transaction. The first
 * statement checks the rules; the others only run if it wrote its row.
 */
async function record(db: D1Database, c: Contribution): Promise<{ recorded: boolean; captured: boolean }> {
  const id = nanoid();
  const now = new Date();
  const done = { sql: 'EXISTS (SELECT 1 FROM war_contributions WHERE id = ?)', params: [id] };
  // c.side is one of two literals, never request text
  const score = `${c.side}_score`;
  const progress = `${c.side}_points`;

  const isOperation = c.type !== 'MISSION';
  const statements = [
    db
      .prepare(
        `INSERT INTO war_contributions
           (id, war_id, character_id, faction_id, objective_id, contribution_type, points, created_at)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?
         WHERE EXISTS (SELECT 1 FROM faction_wars WHERE id = ? AND status = 'ACTIVE')
           AND (? = 0 OR NOT EXISTS (
             SELECT 1 FROM war_contributions
             WHERE character_id = ? AND contribution_type != 'MISSION' AND created_at > ?))
           AND (? = 0 OR EXISTS (
             SELECT 1 FROM character_finances WHERE character_id = ? AND primary_currency_balance >= ?))`
      )
      .bind(
        id, c.warId, c.characterId, c.factionId, c.objectiveId, c.type, c.points, now.toISOString(),
        c.warId,
        isOperation ? 1 : 0, c.characterId, new Date(now.getTime() - COOLDOWN_MINUTES * 60_000).toISOString(),
        c.cost, c.characterId, c.cost
      ),
  ];

  if (c.cost > 0) {
    statements.push(
      db
        .prepare(
          `UPDATE character_finances
           SET primary_currency_balance = primary_currency_balance - ?,
               total_spent_career = total_spent_career + ?, updated_at = datetime('now')
           WHERE character_id = ? AND ${done.sql}`
        )
        .bind(c.cost, c.cost, c.characterId, id),
      ledgerStatement(
        db,
        { characterId: c.characterId, type: 'PURCHASE', change: -c.cost, description: 'War supplies' },
        done
      )
    );
  }

  if (c.points > 0) {
    statements.push(
      db
        .prepare(
          `UPDATE faction_wars SET ${score} = ${score} + ?, updated_at = datetime('now')
           WHERE id = ? AND ${done.sql}`
        )
        .bind(c.points, c.warId, id),
      db
        .prepare(
          `UPDATE war_objectives SET ${progress} = MIN(target_points, ${progress} + ?)
           WHERE id = ? AND captured_at IS NULL AND ${done.sql}`
        )
        .bind(c.points, c.objectiveId, id),
      db
        .prepare(
          `UPDATE war_objectives SET captured_by_faction_id = ?, captured_at = ?, captured_with = ?
           WHERE id = ? AND captured_at IS NULL AND ${progress} >= target_points AND ${done.sql}`
        )
        .bind(c.factionId, now.toISOString(), id, c.objectiveId, id),
      db
        .prepare(
          `UPDATE faction_wars
           SET ${score} = ${score} + (SELECT bonus_points FROM war_objectives WHERE captured_with = ?)
           WHERE id = ? AND EXISTS (SELECT 1 FROM war_objectives WHERE captured_with = ?)`
        )
        .bind(id, c.warId, id),
      db
        .prepare(
          `UPDATE regions SET controlling_faction_id = ?, updated_at = datetime('now')
           WHERE id = (SELECT region_id FROM war_objectives WHERE captured_with = ?)`
        )
        .bind(c.factionId, id)
    );
  }

  // Missions carry their own reputation rewards
  if (isOperation && c.points > 0) {
    statements.push(
      reputationStatement(db, c.characterId, c.factionId, OWN_REPUTATION, done),
      reputationStatement(db, c.characterId, c.enemyId, ENEMY_REPUTATION, done)
    );
  }

  const [inserted] = await db.batch(statements);
  if (!inserted || inserted.meta.changes === 0) return { recorded: false, captured: false };

  const capture = await db
    .prepare('SELECT 1 AS captured FROM war_objectives WHERE captured_with = ?')
    .bind(id)
    .first();
  return { recorded: true, captured: capture !== null };
}

interface Feed {
  WAR_THEATER: DurableObjectNamespace;
}

/** Tell everyone watching. The war is already saved, so a failure here is only logged. */
async function publish(env: Feed, payload: WarFeedMessage['payload']): Promise<void> {
  try {
    const feed = env.WAR_THEATER.get(env.WAR_THEATER.idFromName('global'));
    await feed.fetch('http://internal/broadcast', {
      method: 'POST',
      body: JSON.stringify({ type: 'WAR_UPDATE', payload } satisfies WarFeedMessage),
    });
  } catch (err) {
    console.error('Could not send the war update to the live feed', err);
  }
}

/** The open district this side is closest to taking, so every point counts. */
async function nearestObjective(db: D1Database, warId: string, side: Side) {
  return db
    .prepare(
      `SELECT o.id, r.name FROM war_objectives o LEFT JOIN regions r ON r.id = o.region_id
       WHERE o.war_id = ? AND o.captured_at IS NULL
       ORDER BY o.target_points - o.${side}_points, o.sequence_order LIMIT 1`
    )
    .bind(warId)
    .first<{ id: string; name: string | null }>();
}

export class WarError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: 400 | 403 | 404 | 429 = 400
  ) {
    super(message);
  }
}

/** Run an operation for the character's side of a war. */
export async function runOperation(
  env: Feed & { DB: D1Database },
  characterId: string,
  warId: string,
  type: OperationType,
  objectiveId?: string
) {
  const db = env.DB;
  const war = (await refreshWars(db)).find((w) => w.id === warId);
  if (!war) throw new WarError('WAR_NOT_FOUND', 'This war is over.', 404);

  const { side, reason } = chooseSide(war, await getStandings(db, characterId));
  if (!side) throw new WarError('NO_AFFILIATION', reason!, 403);

  const target = objectiveId
    ? await db
        .prepare(
          `SELECT o.id, r.name FROM war_objectives o LEFT JOIN regions r ON r.id = o.region_id
           WHERE o.id = ? AND o.war_id = ? AND o.captured_at IS NULL`
        )
        .bind(objectiveId, warId)
        .first<{ id: string; name: string | null }>()
    : await nearestObjective(db, warId, side);
  if (objectiveId && !target) {
    throw new WarError('OBJECTIVE_CLOSED', 'That district has already been taken. Pick another.');
  }

  const cooldownEndsAt = await getCooldown(db, characterId);
  if (cooldownEndsAt) {
    throw new WarError('ON_COOLDOWN', 'You are lying low after your last operation.', 429);
  }

  const operation = OPERATIONS[type];
  let check: ReturnType<typeof rollSkillCheck> | null = null;
  if (operation.skill) {
    const skill = await getSkillCheckData(db, characterId, operation.skill);
    check = rollSkillCheck(skill?.totalBonus ?? 0, operation.difficulty);
  }
  const success = check?.success ?? true;

  const { recorded, captured } = await record(db, {
    warId,
    characterId,
    factionId: war[`${side}_faction_id`],
    enemyId: war[`${side === 'attacker' ? 'defender' : 'attacker'}_faction_id`],
    side,
    objectiveId: target?.id ?? null,
    type,
    points: success ? operation.points : 0,
    cost: operation.cost,
  });
  if (!recorded) {
    // The rules were checked again as the row was written; say which one failed
    if (await getCooldown(db, characterId)) {
      throw new WarError('ON_COOLDOWN', 'You are lying low after your last operation.', 429);
    }
    if (operation.cost > 0) {
      throw new WarError('INSUFFICIENT_FUNDS', `You need ¥${operation.cost} for this.`);
    }
    throw new WarError('WAR_NOT_FOUND', 'This war is over.', 404);
  }

  await refreshWars(db); // this may have won the war
  await publish(env, { warId, characterId });

  return {
    success,
    points: success ? operation.points : 0,
    cost: operation.cost,
    district: target?.name ?? null,
    captured,
    reputationGained: success ? OWN_REPUTATION : 0,
    factionName: war[`${side}_name`],
    roll: check && { roll: check.roll, total: check.total, difficulty: operation.difficulty },
  };
}

/** A finished mission counts for the faction that gave it out, if it is at war. */
export async function contributeMission(
  env: Feed & { DB: D1Database },
  characterId: string,
  factionId: string,
  tier: number
) {
  const wars = await refreshWars(env.DB);
  const war = wars.find((w) => w.attacker_faction_id === factionId || w.defender_faction_id === factionId);
  if (!war) return null;

  const side: Side = war.attacker_faction_id === factionId ? 'attacker' : 'defender';
  const target = await nearestObjective(env.DB, war.id, side);
  const points = missionPoints(tier);
  const { recorded, captured } = await record(env.DB, {
    warId: war.id,
    characterId,
    factionId,
    enemyId: war[`${side === 'attacker' ? 'defender' : 'attacker'}_faction_id`],
    side,
    objectiveId: target?.id ?? null,
    type: 'MISSION',
    points,
    cost: 0,
  });
  if (!recorded) return null;

  await refreshWars(env.DB);
  await publish(env, { warId: war.id, characterId });
  return { warName: war.name, points, captured, district: target?.name ?? null };
}

/** When the character can run another operation, or null if they can now. */
async function getCooldown(db: D1Database, characterId: string): Promise<string | null> {
  const last = await db
    .prepare(
      `SELECT MAX(created_at) AS at FROM war_contributions
       WHERE character_id = ? AND contribution_type != 'MISSION'`
    )
    .bind(characterId)
    .first<{ at: string | null }>();
  if (!last?.at) return null;
  const endsAt = Date.parse(last.at) + COOLDOWN_MINUTES * 60_000;
  return endsAt > Date.now() ? new Date(endsAt).toISOString() : null;
}

// =============================================================================
// VIEWS
// =============================================================================

function describeWar(war: WarRow) {
  const side = (s: Side) => ({
    id: war[`${s}_faction_id`],
    name: war[`${s}_name`],
    color: war[`${s}_color`],
    score: war[`${s}_score`],
    forcesPerHour: forcesPerHour(war[`${s}_power`]),
  });
  return {
    id: war.id,
    name: war.name ?? `${war.attacker_name} against ${war.defender_name}`,
    briefing: war.briefing,
    status: war.status,
    attacker: side('attacker'),
    defender: side('defender'),
    victoryScore: war.victory_score,
    winnerId: war.winner_faction_id,
    startedAt: war.started_at,
    endsAt: war.ends_at,
    endedAt: war.ended_at,
  };
}

/** Active wars, optionally only those a faction is in. */
export async function listActiveWars(db: D1Database, factionId?: string) {
  return (await refreshWars(db))
    .filter((w) => !factionId || [w.attacker_faction_id, w.defender_faction_id].includes(factionId))
    .map(describeWar);
}

/** Everything the War Theater page shows, for one character. */
export async function getTheater(db: D1Database, characterId: string) {
  const wars = await refreshWars(db);

  const [standings, objectives, totals, districts, events, past, finances, cooldownEndsAt, operations] =
    await Promise.all([
      getStandings(db, characterId),
      db
        .prepare(
          `SELECT o.*, r.name AS region_name, r.description AS region_description
           FROM war_objectives o
           JOIN faction_wars w ON w.id = o.war_id AND w.status = 'ACTIVE'
           LEFT JOIN regions r ON r.id = o.region_id
           ORDER BY o.sequence_order`
        )
        .all<ObjectiveRow>(),
      db
        .prepare(
          `SELECT c.war_id, c.faction_id, c.character_id, ch.handle, SUM(c.points) AS points
           FROM war_contributions c
           JOIN faction_wars w ON w.id = c.war_id AND w.status = 'ACTIVE'
           JOIN characters ch ON ch.id = c.character_id
           GROUP BY c.war_id, c.faction_id, c.character_id
           HAVING SUM(c.points) > 0
           ORDER BY points DESC, ch.handle`
        )
        .all<{ war_id: string; faction_id: string; character_id: string; handle: string; points: number }>(),
      db
        .prepare(
          `SELECT r.id, r.name, r.description, r.controlling_faction_id AS faction_id,
                  f.name AS faction_name, f.colors_primary AS faction_color
           FROM regions r LEFT JOIN factions f ON f.id = r.controlling_faction_id
           ORDER BY r.name`
        )
        .all<{
          id: string; name: string; description: string | null;
          faction_id: string | null; faction_name: string | null; faction_color: string | null;
        }>(),
      db
        .prepare(
          `SELECT c.id, c.war_id, c.contribution_type, c.points, c.created_at, ch.handle,
                  f.name AS faction_name, f.colors_primary AS faction_color, r.name AS region_name,
                  (o.captured_with = c.id) AS captured
           FROM war_contributions c
           JOIN faction_wars w ON w.id = c.war_id AND w.status = 'ACTIVE'
           JOIN characters ch ON ch.id = c.character_id
           JOIN factions f ON f.id = c.faction_id
           LEFT JOIN war_objectives o ON o.id = c.objective_id
           LEFT JOIN regions r ON r.id = o.region_id
           WHERE c.points > 0
           ORDER BY c.created_at DESC LIMIT 12`
        )
        .all<{
          id: string; war_id: string; contribution_type: ContributionType; points: number;
          created_at: string; handle: string; faction_name: string; faction_color: string | null;
          region_name: string | null; captured: number | null;
        }>(),
      db
        .prepare(
          `${selectWars(
            `(SELECT COALESCE(SUM(points), 0) FROM war_contributions
              WHERE war_id = w.id AND character_id = ? AND faction_id = w.winner_faction_id) AS my_points,`
          )}
           WHERE w.status = 'CONCLUDED' ORDER BY w.ended_at DESC LIMIT 5`
        )
        .bind(characterId)
        .all<WarRow & { my_points: number }>(),
      db
        .prepare('SELECT primary_currency_balance AS credits FROM character_finances WHERE character_id = ?')
        .bind(characterId)
        .first<{ credits: number }>(),
      getCooldown(db, characterId),
      Promise.all(
        Object.entries(OPERATIONS).map(async ([type, operation]) => {
          const skill = operation.skill && (await getSkillCheckData(db, characterId, operation.skill));
          return {
            type,
            name: operation.name,
            description: operation.description,
            points: operation.points,
            cost: operation.cost,
            skill: skill ? skill.skillName : null,
            successChance: skill ? skillCheckOdds(skill.totalBonus, operation.difficulty) : 100,
          };
        })
      ),
    ]);

  const contested = new Set(
    objectives.results.filter((o) => !o.captured_at).map((o) => o.region_id)
  );

  return {
    wars: wars.map((war) => {
      const { side, reason } = chooseSide(war, standings);
      const mySide = side && war[`${side}_faction_id`];
      const ranking = totals.results.filter((t) => t.war_id === war.id);
      const mine = ranking.filter((t) => t.character_id === characterId);
      const allies = ranking.filter((t) => t.faction_id === mySide);
      const myRank = allies.findIndex((t) => t.character_id === characterId) + 1;
      return {
        ...describeWar(war),
        objectives: objectives.results
          .filter((o) => o.war_id === war.id)
          .map((o) => ({
            id: o.id,
            name: o.region_name ?? 'Unknown district',
            description: o.region_description,
            targetPoints: o.target_points,
            bonusPoints: o.bonus_points,
            attackerPoints: o.attacker_points,
            defenderPoints: o.defender_points,
            capturedBy: o.captured_by_faction_id,
          })),
        mySide,
        cannotFightReason: reason,
        myPoints: mine.reduce((sum, t) => sum + t.points, 0),
        myRank: myRank || null,
        topContributors: ranking
          .slice(0, 5)
          .map((t) => ({ handle: t.handle, factionId: t.faction_id, points: t.points })),
      };
    }),
    districts: districts.results.map((d) => ({
      id: d.id,
      name: d.name,
      description: d.description,
      controlledBy: d.faction_id && { id: d.faction_id, name: d.faction_name, color: d.faction_color },
      isContested: contested.has(d.id),
    })),
    events: events.results.map((e) => ({
      id: e.id,
      warId: e.war_id,
      at: e.created_at,
      type: e.contribution_type,
      points: e.points,
      handle: e.handle,
      factionName: e.faction_name,
      factionColor: e.faction_color,
      district: e.region_name,
      captured: e.captured === 1,
    })),
    pastWars: past.results.map((w) => ({
      ...describeWar(w),
      myPayout: w.my_points * CREDITS_PER_POINT,
    })),
    operations,
    cooldownEndsAt,
    credits: finances?.credits ?? 0,
    rules: { creditsPerPoint: CREDITS_PER_POINT, victoryReputation: VICTORY_REPUTATION, cooldownMinutes: COOLDOWN_MINUTES },
  };
}
