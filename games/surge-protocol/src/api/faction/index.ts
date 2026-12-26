/**
 * Surge Protocol - Faction Routes
 *
 * Endpoints:
 * - GET /factions - List all factions
 * - GET /factions/wars/active - Active wars
 * - GET /factions/wars/theater - Everything the War Theater shows (auth)
 * - POST /factions/wars/:warId/contribute - Run an operation in a war (auth)
 * - GET /factions/:id - Faction details
 * - GET /factions/:id/standing - The character's standing (auth)
 * - GET /factions/:id/members - Characters by standing
 * - POST /factions/:id/join - Join (auth)
 * - POST /factions/:id/leave - Leave (auth)
 */

import { Hono, type Context } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { authMiddleware, requireCharacterMiddleware, type AuthVariables } from '../../middleware/auth';
import { getAllFactions, getFactionReputation, reputationStatement } from '../../db';
import type { Faction } from '../../db/types';
import {
  getMemberRank,
  getNextTier,
  getPerks,
  getReputationTier,
  JOIN_REPUTATION,
  LEAVE_PENALTY,
  parseReputationMap,
} from '../../game/factions';
import { getTheater, listActiveWars, OPERATIONS, runOperation, WarError, type OperationType } from './wars';

type Bindings = {
  DB: D1Database;
  CACHE: KVNamespace;
  WAR_THEATER: DurableObjectNamespace;
  JWT_SECRET: string;
};

type Env = { Bindings: Bindings; Variables: AuthVariables };

const contributeSchema = z.object({
  contributionType: z.enum(Object.keys(OPERATIONS) as [OperationType, ...OperationType[]]),
  objectiveId: z.string().max(64).optional(),
});

export const factionRoutes = new Hono<Env>();


function fail(c: Context, status: 400 | 403 | 404 | 429, code: string, message: string) {
  return c.json({ success: false, errors: [{ code, message }] }, status);
}

const ids = (json: string | null): string[] => (json ? (JSON.parse(json) as string[]) : []);

const findFaction = (db: D1Database, id: string) =>
  db.prepare('SELECT * FROM factions WHERE id = ?').bind(id).first<Faction>();

// =============================================================================
// FACTION LIST
// =============================================================================

factionRoutes.get('/', async (c) => {
  const { results } = await c.env.DB
    .prepare(
      `SELECT f.id, f.code, f.name, f.tagline, f.faction_type, f.description, f.colors_primary, f.joinable_by_player,
              (SELECT COUNT(*) FROM faction_wars
               WHERE status = 'ACTIVE' AND f.id IN (attacker_faction_id, defender_faction_id)) AS active_wars,
              (SELECT COUNT(*) FROM regions WHERE controlling_faction_id = f.id) AS districts
       FROM factions f ORDER BY f.name`
    )
    .all<Faction & { active_wars: number; districts: number }>();

  return c.json({
    success: true,
    data: {
      factions: results.map((f) => ({
        id: f.id,
        code: f.code,
        name: f.name,
        tagline: f.tagline,
        factionType: f.faction_type,
        description: f.description,
        color: f.colors_primary,
        isJoinable: f.joinable_by_player === 1,
        activeWars: f.active_wars,
        districts: f.districts,
      })),
      count: results.length,
    },
  });
});

// =============================================================================
// WARS (before /:id, which would match them)
// =============================================================================

factionRoutes.get('/wars/active', async (c) => {
  const wars = await listActiveWars(c.env.DB);
  return c.json({ success: true, data: { wars, count: wars.length } });
});

factionRoutes.get('/wars/theater', authMiddleware(), requireCharacterMiddleware(), async (c) =>
  c.json({ success: true, data: await getTheater(c.env.DB, c.get('characterId')!) })
);

factionRoutes.post(
  '/wars/:warId/contribute',
  authMiddleware(), requireCharacterMiddleware(),
  zValidator('json', contributeSchema),
  async (c) => {
    const { contributionType, objectiveId } = c.req.valid('json');
    try {
      const result = await runOperation(
        c.env,
        c.get('characterId')!,
        c.req.param('warId'),
        contributionType,
        objectiveId
      );
      return c.json({ success: true, data: result });
    } catch (err) {
      if (err instanceof WarError) return fail(c, err.status, err.code, err.message);
      throw err;
    }
  }
);

// =============================================================================
// ONE FACTION
// =============================================================================

factionRoutes.get('/:id', async (c) => {
  const db = c.env.DB;
  const faction = await findFaction(db, c.req.param('id'));
  if (!faction) return fail(c, 404, 'NOT_FOUND', 'Faction not found');

  const [factions, activeWars, districts, jobs, stats] = await Promise.all([
    getAllFactions(db),
    listActiveWars(db, faction.id),
    db
      .prepare('SELECT id, name, description FROM regions WHERE controlling_faction_id = ? ORDER BY name')
      .bind(faction.id)
      .all<{ id: string; name: string; description: string | null }>(),
    db
      .prepare(
        `SELECT id, name, tier_requirement, base_pay, required_reputation, reputation_rewards
         FROM mission_definitions WHERE source_faction_id = ? ORDER BY tier_requirement, base_pay`
      )
      .bind(faction.id)
      .all<{
        id: string; name: string; tier_requirement: number; base_pay: number;
        required_reputation: string | null; reputation_rewards: string | null;
      }>(),
    db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM character_reputations WHERE faction_id = ? AND is_member = 1) AS members,
           (SELECT COUNT(*) FROM faction_wars WHERE winner_faction_id = ?) AS wars_won,
           (SELECT COUNT(*) FROM faction_wars WHERE status = 'CONCLUDED' AND winner_faction_id != ?
              AND ? IN (attacker_faction_id, defender_faction_id)) AS wars_lost`
      )
      .bind(faction.id, faction.id, faction.id, faction.id)
      .first<{ members: number; wars_won: number; wars_lost: number }>(),
  ]);

  const named = (json: string | null) =>
    ids(json).flatMap((id) => {
      const other = factions.find((f) => f.id === id);
      return other ? [{ id, name: other.name, color: other.colors_primary }] : [];
    });

  return c.json({
    success: true,
    data: {
      faction: {
        id: faction.id,
        code: faction.code,
        name: faction.name,
        tagline: faction.tagline,
        factionType: faction.faction_type,
        description: faction.description,
        color: faction.colors_primary,
        isJoinable: faction.joinable_by_player === 1,
      },
      allies: named(faction.allied_factions),
      enemies: named(faction.enemy_factions),
      activeWars,
      districts: districts.results,
      jobs: jobs.results.map((job) => ({
        id: job.id,
        name: job.name,
        tier: job.tier_requirement,
        pay: job.base_pay,
        requiredReputation: parseReputationMap(job.required_reputation)[faction.id] ?? null,
        reputationReward: parseReputationMap(job.reputation_rewards)[faction.id] ?? 0,
      })),
      stats: {
        members: stats?.members ?? 0,
        warsWon: stats?.wars_won ?? 0,
        warsLost: stats?.wars_lost ?? 0,
      },
    },
  });
});

/** Why this character cannot join, or null if they can. */
async function getJoinProblem(
  db: D1Database,
  characterId: string,
  faction: Faction
): Promise<{ code: string; message: string } | null> {
  if (faction.joinable_by_player !== 1) {
    return { code: 'NOT_JOINABLE', message: `${faction.name} does not take couriers as members.` };
  }
  const reputation = await getFactionReputation(db, characterId, faction.id);
  if (reputation?.is_member === 1) {
    return { code: 'ALREADY_MEMBER', message: 'You are already a member.' };
  }
  const value = reputation?.current_value ?? 0;
  if (value < JOIN_REPUTATION) {
    return {
      code: 'INSUFFICIENT_REPUTATION',
      message: `Needs ${JOIN_REPUTATION} standing. You have ${value}.`,
    };
  }
  const { results } = await db
    .prepare(
      `SELECT f.name, f.id FROM character_reputations cr JOIN factions f ON f.id = cr.faction_id
       WHERE cr.character_id = ? AND cr.is_member = 1`
    )
    .bind(characterId)
    .all<{ id: string; name: string }>();
  const rival = results.find((f) => ids(faction.enemy_factions).includes(f.id));
  return rival
    ? { code: 'RIVAL_MEMBER', message: `You belong to ${rival.name}, their rival. Leave it first.` }
    : null;
}

factionRoutes.get('/:id/standing', authMiddleware(), requireCharacterMiddleware(), async (c) => {
  const db = c.env.DB;
  const characterId = c.get('characterId')!;
  const faction = await findFaction(db, c.req.param('id'));
  if (!faction) return fail(c, 404, 'NOT_FOUND', 'Faction not found');

  const [reputation, missions, joinProblem] = await Promise.all([
    getFactionReputation(db, characterId, faction.id),
    db
      .prepare(
        `SELECT COUNT(*) AS done FROM character_missions cm
         JOIN mission_definitions md ON md.id = cm.mission_definition_id
         WHERE cm.character_id = ? AND cm.status = 'COMPLETED' AND md.source_faction_id = ?`
      )
      .bind(characterId, faction.id)
      .first<{ done: number }>(),
    getJoinProblem(db, characterId, faction),
  ]);
  const value = reputation?.current_value ?? 0;
  const isMember = reputation?.is_member === 1;

  return c.json({
    success: true,
    data: {
      standing: {
        reputationValue: value,
        reputationTier: getReputationTier(value),
        isMember,
        rank: isMember ? getMemberRank(value) : null,
        missionsCompleted: missions?.done ?? 0,
        totalGained: reputation?.total_gained ?? 0,
        totalLost: reputation?.total_lost ?? 0,
      },
      perks: getPerks(value),
      nextTier: getNextTier(value),
      canJoin: joinProblem === null,
      joinProblem: isMember ? null : joinProblem?.message ?? null,
      leavePenalty: LEAVE_PENALTY,
    },
  });
});

const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

factionRoutes.get('/:id/members', zValidator('query', pageSchema), async (c) => {
  const factionId = c.req.param('id');
  const { limit, offset } = c.req.valid('query');

  const [members, count] = await Promise.all([
    c.env.DB
      .prepare(
        `SELECT c.handle, c.current_tier, cr.current_value, cr.is_member
         FROM character_reputations cr JOIN characters c ON c.id = cr.character_id
         WHERE cr.faction_id = ? AND (cr.is_member = 1 OR cr.current_value > 0)
         ORDER BY cr.current_value DESC, c.handle LIMIT ? OFFSET ?`
      )
      .bind(factionId, limit, offset)
      .all<{ handle: string; current_tier: number; current_value: number; is_member: number }>(),
    c.env.DB
      .prepare(
        `SELECT COUNT(*) AS total FROM character_reputations
         WHERE faction_id = ? AND (is_member = 1 OR current_value > 0)`
      )
      .bind(factionId)
      .first<{ total: number }>(),
  ]);
  const total = count?.total ?? 0;

  return c.json({
    success: true,
    data: {
      members: members.results.map((m) => ({
        handle: m.handle,
        tier: m.current_tier,
        reputation: m.current_value,
        isMember: m.is_member === 1,
        rank: m.is_member === 1 ? getMemberRank(m.current_value) : null,
      })),
      total,
      pagination: { limit, offset, hasMore: offset + limit < total },
    },
  });
});

factionRoutes.post('/:id/join', authMiddleware(), requireCharacterMiddleware(), async (c) => {
  const db = c.env.DB;
  const characterId = c.get('characterId')!;
  const faction = await findFaction(db, c.req.param('id'));
  if (!faction) return fail(c, 404, 'NOT_FOUND', 'Faction not found');

  const problem = await getJoinProblem(db, characterId, faction);
  if (problem) {
    return fail(c, problem.code === 'ALREADY_MEMBER' ? 400 : 403, problem.code, problem.message);
  }

  await db
    .prepare(
      `UPDATE character_reputations SET is_member = 1, updated_at = datetime('now')
       WHERE character_id = ? AND faction_id = ?`
    )
    .bind(characterId, faction.id)
    .run();

  return c.json({ success: true, data: { message: `Welcome to ${faction.name}.` } });
});

factionRoutes.post('/:id/leave', authMiddleware(), requireCharacterMiddleware(), async (c) => {
  const db = c.env.DB;
  const characterId = c.get('characterId')!;
  const factionId = c.req.param('id');

  const member = {
    sql: 'EXISTS (SELECT 1 FROM character_reputations WHERE character_id = ? AND faction_id = ? AND is_member = 1)',
    params: [characterId, factionId],
  };
  const [, left] = await db.batch([
    reputationStatement(db, characterId, factionId, -LEAVE_PENALTY, member),
    db
      .prepare(
        'UPDATE character_reputations SET is_member = 0 WHERE character_id = ? AND faction_id = ? AND is_member = 1'
      )
      .bind(characterId, factionId),
  ]);
  if (!left || left.meta.changes === 0) {
    return fail(c, 400, 'NOT_MEMBER', 'You are not a member of this faction.');
  }

  return c.json({
    success: true,
    data: { message: 'You have left the faction.', reputationPenalty: -LEAVE_PENALTY },
  });
});
