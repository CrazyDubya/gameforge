/**
 * Surge Protocol - Fights
 *
 * A fight is one combat_instances row owned by one character. The rules live in
 * src/game/combat/engine.ts; this file loads the courier, saves each turn and
 * settles the result.
 *
 * replay_seed holds a version that changes on every write. A turn only counts if
 * the version is still the one it read, so two requests at once cannot both
 * spend an item or collect a reward.
 */

import { nanoid } from 'nanoid';
import { addCharacterXP, getSkillBonuses, hasPerk } from '../../db';
import { DEFEAT_DAMAGE, FIGHT_DAMAGE } from '../../game/drones';
import { getWingman, wearStatement } from '../drones/wingman';
import { TRACK_ABILITIES } from '../../game/combat/abilities';
import { giveItemStatements, ledgerStatement } from '../../db/money';
import {
  abilityProblem, act, attackOptions, createFight, fleeChance, reachableTiles, HEIGHT, RuleError, WIDTH,
  type Action, type Fight, type FightEvent, type Fighter, type Outcome, type Weapon, type WeaponKind,
} from '../../game/combat/engine';
import { ENEMIES } from '../../game/combat/enemies';
import { getAttributeModifier } from '../../game/mechanics/dice';

/** A won street fight cannot be repeated for this long. */
export const COOLDOWN_MINUTES = 30;
/** Losing leaves this share of full health, and the ambulance sends a bill. */
const DEFEAT_HEALTH = 0.25;
export const DEFEAT_BILL = 40;
/** First aid is free up to this share of full health. Past it, 1 credit a point. */
const FREE_HEALTH = 0.5;
/** What a mission's cargo suffers */
export const CARGO_DAMAGE: Record<Outcome, number> = { VICTORY: 0, RETREAT: 10, DEFEAT: 25 };

export const ISSUED: Record<WeaponKind, Weapon> = {
  melee: { name: 'Shock Baton', kind: 'melee', damage: 6, accuracy: 1 },
  ranged: { name: 'Dart Pistol', kind: 'ranged', damage: 4, accuracy: 0, range: 4 },
};

export class FightError extends Error {
  constructor(public code: string, message: string, public status: 400 | 404 | 409 = 400) {
    super(message);
  }
}

interface EncounterRow {
  id: string;
  name: string;
  description: string | null;
  encounter_type: string;
  difficulty_rating: number;
  enemy_spawn_groups: string;
  xp_reward: number;
  cred_reward: number;
  item_drops: string | null;
  retreat_possible: number;
}

interface FightRow {
  id: string;
  character_id: string;
  encounter_id: string;
  status: string;
  turn_order: string;
  player_participants: string;
  enemy_participants: string;
  action_log: string;
  replay_seed: number;
  ended_at: string | null;
  outcome: Outcome | null;
  xp_earned: number;
  loot_dropped: string | null;
}

interface MissionLink {
  runId: string;
  checkpointId: string;
}

interface Rewards {
  xp: number;
  credits: number;
  items: Array<{ id: string; name: string }>;
  bill: number;
}

/** turn_order holds everything about the fight that is not a fighter or the log. */
type TurnState = Omit<Fight, 'player' | 'enemies' | 'log'> & { mission: MissionLink | null; rewards: Rewards | null };

const newVersion = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

function unpack(row: FightRow): { fight: Fight; mission: MissionLink | null; rewards: Rewards | null } {
  const { mission, rewards, ...state } = JSON.parse(row.turn_order) as TurnState;
  return {
    mission,
    rewards,
    fight: {
      ...state,
      player: (JSON.parse(row.player_participants) as [Fighter])[0],
      enemies: JSON.parse(row.enemy_participants) as Fighter[],
      log: JSON.parse(row.action_log) as FightEvent[],
    },
  };
}

function pack(fight: Fight, mission: MissionLink | null, rewards: Rewards | null) {
  const { player, enemies, log, ...state } = fight;
  return {
    turn: JSON.stringify({ ...state, mission, rewards } satisfies TurnState),
    player: JSON.stringify([player]),
    enemies: JSON.stringify(enemies),
    log: JSON.stringify(log),
    defeated: enemies.filter((e) => e.hp <= 0).length,
  };
}

// =============================================================================
// THE COURIER
// =============================================================================

async function loadCourier(db: D1Database, characterId: string) {
  const [character, attributes, skills, bonuses, gear, balance, wingman] = await Promise.all([
    db.prepare('SELECT id, street_name, legal_name, current_health, max_health, current_tier, track_id FROM characters WHERE id = ?')
      .bind(characterId)
      .first<{ id: string; street_name: string | null; legal_name: string; current_health: number; max_health: number; current_tier: number; track_id: string | null }>(),
    db.prepare(
      `SELECT ad.code, ca.current_value + ca.bonus_from_augments + ca.bonus_from_items
              + ca.bonus_from_conditions + ca.temporary_modifier AS value
       FROM character_attributes ca JOIN attribute_definitions ad ON ad.id = ca.attribute_id
       WHERE ca.character_id = ?`
    ).bind(characterId).all<{ code: string; value: number }>(),
    db.prepare(
      `SELECT sd.code, cs.current_level AS level FROM character_skills cs
       JOIN skill_definitions sd ON sd.id = cs.skill_id
       WHERE cs.character_id = ? AND sd.code IN ('MELEE', 'FIREARMS')`
    ).bind(characterId).all<{ code: string; level: number }>(),
    getSkillBonuses(db, characterId),
    db.prepare(
      `SELECT COALESCE(ci.custom_name, i.name) AS name, w.is_ranged, w.base_damage_flat, w.accuracy_modifier, w.range_short_m,
              w.id AS weapon_id, a.armor_value, a.agility_penalty
       FROM character_inventory ci
       JOIN item_definitions i ON i.id = ci.item_definition_id
       LEFT JOIN weapon_definitions w ON w.item_id = i.id
       LEFT JOIN armor_definitions a ON a.item_id = i.id
       WHERE ci.character_id = ? AND ci.equipped_slot IS NOT NULL AND ci.is_broken = 0`
    ).bind(characterId).all<{
      name: string; is_ranged: number | null; base_damage_flat: number | null; accuracy_modifier: number | null;
      range_short_m: number | null; weapon_id: string | null; armor_value: number | null; agility_penalty: number | null;
    }>(),
    db.prepare('SELECT primary_currency_balance AS credits FROM character_finances WHERE character_id = ?')
      .bind(characterId).first<{ credits: number }>(),
    getWingman(db, characterId),
  ]);
  if (!character) throw new FightError('NOT_FOUND', 'Character not found', 404);

  // 6 or 7 is an ordinary courier: no bonus and no penalty
  const edge = (code: string) =>
    getAttributeModifier(attributes.results.find((a) => a.code === code)?.value ?? 6) + 2;
  const level = (code: string) =>
    (skills.results.find((s) => s.code === code)?.level ?? 0) + (bonuses[code] ?? 0);
  const experience = Math.floor(character.current_tier / 2);

  const equipped = (ranged: number, issued: Weapon): Weapon => {
    const found = gear.results.find((g) => g.weapon_id && g.is_ranged === ranged);
    return found
      ? {
          name: found.name, kind: issued.kind, damage: found.base_damage_flat ?? 0, accuracy: found.accuracy_modifier ?? 0,
          ...(ranged ? { range: found.range_short_m ?? 4 } : {}),
        }
      : issued;
  };
  const sum = (key: 'armor_value' | 'agility_penalty') => gear.results.reduce((n, g) => n + (g[key] ?? 0), 0);

  return {
    tier: character.current_tier,
    ability: character.track_id ? TRACK_ABILITIES[character.track_id] : undefined,
    hp: character.current_health,
    maxHp: character.max_health,
    credits: balance?.credits ?? 0,
    fighter: {
      id: character.id,
      name: character.street_name || character.legal_name,
      hp: character.current_health,
      maxHp: character.max_health,
      armor: sum('armor_value') + (wingman?.model.armor ?? 0),
      evasion: edge('AGI') - sum('agility_penalty'),
      speed: 3 + (edge('VEL') > 0 ? 1 : 0),
      initiative: edge('VEL'),
      bonus: {
        melee: edge('PWR') + level('MELEE') + experience,
        ranged: edge('VEL') + level('FIREARMS') + experience,
      },
      weapons: [equipped(0, ISSUED.melee), equipped(1, ISSUED.ranged)],
    },
  };
}

/** Consumables that heal, which are the ones a fight has a use for. */
async function healingItems(db: D1Database, characterId: string) {
  const { results } = await db
    .prepare(
      `SELECT MIN(ci.id) AS id, i.name, SUM(ci.quantity) AS quantity, CAST(json_extract(i.use_effects, '$.healing') AS INTEGER) AS healing
       FROM character_inventory ci JOIN item_definitions i ON i.id = ci.item_definition_id
       WHERE ci.character_id = ? AND ci.quantity > 0 AND json_extract(i.use_effects, '$.healing') > 0
       GROUP BY i.id ORDER BY healing`
    )
    .bind(characterId)
    .all<{ id: string; name: string; quantity: number; healing: number }>();
  return results;
}

// =============================================================================
// FIGHTS
// =============================================================================

const activeFight = (db: D1Database, characterId: string) =>
  db.prepare('SELECT * FROM combat_instances WHERE character_id = ? AND ended_at IS NULL')
    .bind(characterId)
    .first<FightRow>();

export async function isFighting(db: D1Database, characterId: string): Promise<boolean> {
  return (await activeFight(db, characterId)) !== null;
}

async function describeFight(db: D1Database, row: FightRow) {
  const { fight, mission, rewards } = unpack(row);
  const encounter = await db
    .prepare('SELECT name, description, xp_reward, cred_reward FROM combat_encounters WHERE id = ?')
    .bind(row.encounter_id)
    .first<{ name: string; description: string | null; xp_reward: number; cred_reward: number }>();
  const over = fight.outcome !== null;

  return {
    id: row.id,
    name: encounter?.name ?? 'Street fight',
    description: encounter?.description ?? null,
    stakes: { xp: encounter?.xp_reward ?? 0, credits: encounter?.cred_reward ?? 0 },
    isMission: mission !== null,
    width: WIDTH,
    height: HEIGHT,
    ...fight,
    ability: fight.ability ? { ...fight.ability, problem: abilityProblem(fight) } : null,
    fleeChance: fleeChance(fight),
    moves: reachableTiles(fight),
    attacks: over || fight.acted ? [] : attackOptions(fight),
    items: over ? [] : await healingItems(db, row.character_id),
    rewards,
  };
}

export async function getFight(db: D1Database, characterId: string, fightId: string) {
  const row = await db
    .prepare('SELECT * FROM combat_instances WHERE id = ? AND character_id = ?')
    .bind(fightId, characterId)
    .first<FightRow>();
  if (!row) throw new FightError('NOT_FOUND', 'Fight not found', 404);
  return describeFight(db, row);
}

async function openFight(db: D1Database, characterId: string, encounter: EncounterRow, mission: MissionLink | null) {
  const { fighter, ability, tier } = await loadCourier(db, characterId);
  if (fighter.hp <= 0) throw new FightError('TOO_HURT', 'Get patched up before you fight');

  const fight = createFight(fighter, JSON.parse(encounter.enemy_spawn_groups), encounter.retreat_possible === 1, ability);
  fight.tier = tier;
  const id = nanoid();
  const saved = pack(fight, mission, null);
  // combat_instances allows one open fight per character
  const { meta } = await db
    .prepare(
      `INSERT INTO combat_instances (id, character_id, encounter_id, started_at, status, current_round,
         turn_order, player_participants, enemy_participants, action_log, replay_seed)
       VALUES (?, ?, ?, ?, 'PLAYER_TURN', ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`
    )
    .bind(id, characterId, encounter.id, new Date().toISOString(), fight.round,
      saved.turn, saved.player, saved.enemies, saved.log, newVersion())
    .run();
  if (meta.changes === 0) throw new FightError('IN_COMBAT', 'You are already in a fight', 409);

  // The other side can move first, and that can already decide it
  if (fight.outcome) {
    const row = (await activeFight(db, characterId))!;
    await save(db, row, fight, mission, null);
  }
  return getFight(db, characterId, id);
}

/** Pick a street fight from the list. */
export async function startStreetFight(db: D1Database, characterId: string, encounterId: string) {
  const encounter = await db
    .prepare("SELECT * FROM combat_encounters WHERE id = ? AND encounter_type = 'STREET'")
    .bind(encounterId)
    .first<EncounterRow>();
  if (!encounter) throw new FightError('NOT_FOUND', 'Fight not found', 404);

  const { tier } = await loadCourier(db, characterId);
  if (tier < encounter.difficulty_rating) {
    throw new FightError('TIER_REQUIREMENT', `Requires Tier ${encounter.difficulty_rating}`);
  }
  const ready = (await cooldowns(db, characterId)).get(encounterId);
  if (ready) throw new FightError('ON_COOLDOWN', 'They are keeping their heads down. Come back later.');

  return openFight(db, characterId, encounter, null);
}

/** Meet the people a lender sends. The caller checks that they are waiting. */
export async function startCollectionFight(db: D1Database, characterId: string, encounterId: string) {
  const encounter = await db
    .prepare('SELECT * FROM combat_encounters WHERE id = ?').bind(encounterId).first<EncounterRow>();
  if (!encounter) throw new Error(`A lender names an unknown encounter: ${encounterId}`);
  return openFight(db, characterId, encounter, null);
}

/** Start the fight a mission step asks for, or return to it if it is still going. */
export async function startMissionFight(db: D1Database, characterId: string, encounterId: string, mission: MissionLink) {
  const open = await activeFight(db, characterId);
  if (open) {
    if (unpack(open).mission?.checkpointId === mission.checkpointId) return describeFight(db, open);
    throw new FightError('IN_COMBAT', 'Finish the fight you are in first', 409);
  }
  const encounter = await db
    .prepare('SELECT * FROM combat_encounters WHERE id = ?').bind(encounterId).first<EncounterRow>();
  if (!encounter) throw new Error(`Mission step ${mission.checkpointId} names an unknown encounter: ${encounterId}`);
  return openFight(db, characterId, encounter, mission);
}

export type TurnRequest =
  | Exclude<Action, { type: 'HEAL' }>
  | { type: 'ITEM'; itemId: string };

export async function takeTurn(db: D1Database, characterId: string, fightId: string, request: TurnRequest) {
  const row = await db
    .prepare('SELECT * FROM combat_instances WHERE id = ? AND character_id = ?')
    .bind(fightId, characterId)
    .first<FightRow>();
  if (!row) throw new FightError('NOT_FOUND', 'Fight not found', 404);
  if (row.ended_at) throw new FightError('FIGHT_OVER', 'This fight is over');

  const { fight, mission } = unpack(row);
  let action: Action;
  let itemId: string | null = null;
  if (request.type === 'ITEM') {
    const item = (await healingItems(db, characterId)).find((i) => i.id === request.itemId);
    if (!item) throw new FightError('NO_ITEM', 'You do not have that item');
    itemId = item.id;
    action = { type: 'HEAL', amount: item.healing, name: item.name };
  } else {
    action = request;
  }

  try {
    act(fight, action);
  } catch (err) {
    if (err instanceof RuleError) throw new FightError('NOT_ALLOWED', err.message);
    throw err;
  }
  await save(db, row, fight, mission, itemId);
  return getFight(db, characterId, fightId);
}

/** Save a turn, and settle the fight if it just ended. */
async function save(db: D1Database, row: FightRow, fight: Fight, mission: MissionLink | null, itemId: string | null) {
  const version = newVersion();
  const characterId = row.character_id;
  const now = new Date().toISOString();
  const rewards = fight.outcome ? await settle(db, row, fight.outcome) : null;
  const saved = pack(fight, mission, rewards);

  // Every other write checks that this one took hold
  const won = 'EXISTS (SELECT 1 FROM combat_instances WHERE id = ? AND replay_seed = ?)';
  const batch: D1PreparedStatement[] = [
    db.prepare(
      `UPDATE combat_instances
       SET status = ?, current_round = ?, rounds_elapsed = ?, turn_order = ?, player_participants = ?, enemy_participants = ?,
           action_log = ?, damage_dealt_by_player = ?, damage_taken_by_player = ?, enemies_defeated = ?,
           health_items_used = health_items_used + ?, ended_at = ?, outcome = ?, xp_earned = ?, loot_dropped = ?, replay_seed = ?
       WHERE id = ? AND replay_seed = ? AND ended_at IS NULL`
    ).bind(
      fight.outcome ?? 'PLAYER_TURN', fight.round, fight.round, saved.turn, saved.player, saved.enemies,
      saved.log, fight.damageDealt, fight.damageTaken, saved.defeated,
      itemId ? 1 : 0, fight.outcome ? now : null, fight.outcome, rewards?.xp ?? 0,
      rewards ? JSON.stringify(rewards.items.map((i) => i.id)) : null, version,
      row.id, row.replay_seed
    ),
  ];

  if (itemId) {
    batch.push(
      db.prepare(`UPDATE character_inventory SET quantity = quantity - 1 WHERE id = ? AND ${won}`).bind(itemId, row.id, version),
      db.prepare('DELETE FROM character_inventory WHERE id = ? AND quantity <= 0').bind(itemId)
    );
  }

  if (fight.outcome && rewards) {
    const health = fight.outcome === 'DEFEAT' ? Math.ceil(fight.player.maxHp * DEFEAT_HEALTH) : fight.player.hp;
    const guard = { sql: won, params: [row.id, version] };
    const wingman = await getWingman(db, characterId);
    if (wingman?.model.armor) {
      batch.push(wearStatement(db, wingman.id, fight.outcome === 'DEFEAT' ? DEFEAT_DAMAGE : FIGHT_DAMAGE, guard));
    }
    batch.push(
      db.prepare(`UPDATE characters SET current_health = ?, updated_at = datetime('now') WHERE id = ? AND ${won}`)
        .bind(health, characterId, row.id, version),
      db.prepare(
        `INSERT INTO character_finances (id, character_id, primary_currency_balance, total_earned_career)
         SELECT ?, ?, ?, ? WHERE ${won}
         ON CONFLICT(character_id) DO UPDATE SET
           primary_currency_balance = MAX(0, primary_currency_balance + excluded.primary_currency_balance),
           total_earned_career = total_earned_career + excluded.total_earned_career,
           updated_at = datetime('now')`
      ).bind(nanoid(), characterId, rewards.credits - rewards.bill, rewards.credits, row.id, version),
      ...rewards.items.flatMap((item) =>
        giveItemStatements(db, { characterId, itemId: item.id, quantity: 1, from: 'COMBAT', fromId: row.id }, guard)
      )
    );

    if (rewards.credits !== rewards.bill) {
      batch.push(ledgerStatement(db, {
        characterId,
        type: rewards.bill > 0 ? 'MEDICAL' : 'MISSION_REWARD',
        change: rewards.credits - rewards.bill,
        description: rewards.bill > 0 ? 'Ambulance' : 'Won a fight',
      }, guard));
    }

    if (mission) {
      const running = "(SELECT id FROM character_missions WHERE id = ? AND status = 'IN_PROGRESS')";
      if (fight.outcome === 'VICTORY') {
        batch.push(
          db.prepare(
            `UPDATE mission_checkpoints SET is_completed = 1, completed_at = datetime('now')
             WHERE id = ? AND mission_instance_id IN ${running} AND ${won}`
          ).bind(mission.checkpointId, mission.runId, row.id, version)
        );
      } else {
        batch.push(
          db.prepare(
            `UPDATE character_missions SET cargo_current_condition = MAX(0, COALESCE(cargo_current_condition, 100) - ?)
             WHERE id IN ${running} AND ${won}`
          ).bind(CARGO_DAMAGE[fight.outcome], mission.runId, row.id, version)
        );
      }
      batch.push(
        db.prepare(
          `INSERT INTO mission_log (id, mission_instance_id, event_type, event_data)
           SELECT ?, id, 'COMBAT_RESOLVED', ? FROM character_missions WHERE id = ? AND ${won}`
        ).bind(nanoid(), JSON.stringify({ fightId: row.id, outcome: fight.outcome }), mission.runId, row.id, version)
      );
    }
  }

  const [update] = await db.batch(batch);
  if (update!.meta.changes === 0) {
    throw new FightError('TURN_ALREADY_TAKEN', 'That turn was already played', 409);
  }
  if (rewards && rewards.xp > 0) await addCharacterXP(db, characterId, rewards.xp);
}

async function settle(db: D1Database, row: FightRow, outcome: Outcome): Promise<Rewards> {
  if (outcome === 'RETREAT') return { xp: 0, credits: 0, items: [], bill: 0 };
  if (outcome === 'DEFEAT') {
    const { credits } = await loadCourier(db, row.character_id);
    return { xp: 0, credits: 0, items: [], bill: Math.max(0, Math.min(DEFEAT_BILL, credits)) };
  }
  const encounter = await db
    .prepare('SELECT xp_reward, cred_reward, item_drops FROM combat_encounters WHERE id = ?')
    .bind(row.encounter_id)
    .first<Pick<EncounterRow, 'xp_reward' | 'cred_reward' | 'item_drops'>>();

  const drops = JSON.parse(encounter?.item_drops ?? '[]') as Array<{ item: string; chance: number }>;
  const items: Rewards['items'] = [];
  for (const drop of drops) {
    if (Math.random() * 100 >= drop.chance) continue;
    const item = await db.prepare('SELECT id, name FROM item_definitions WHERE id = ?')
      .bind(drop.item).first<{ id: string; name: string }>();
    if (item) items.push(item);
  }
  return { xp: encounter?.xp_reward ?? 0, credits: encounter?.cred_reward ?? 0, items, bill: 0 };
}

// =============================================================================
// BETWEEN FIGHTS
// =============================================================================

/** When each street fight won recently can be fought again. */
async function cooldowns(db: D1Database, characterId: string): Promise<Map<string, string>> {
  const since = new Date(Date.now() - COOLDOWN_MINUTES * 60_000).toISOString();
  const { results } = await db
    .prepare(
      `SELECT encounter_id, MAX(ended_at) AS ended FROM combat_instances
       WHERE character_id = ? AND outcome = 'VICTORY' AND ended_at > ? GROUP BY encounter_id`
    )
    .bind(characterId, since)
    .all<{ encounter_id: string; ended: string }>();
  return new Map(results.map((r) => [
    r.encounter_id, new Date(new Date(r.ended).getTime() + COOLDOWN_MINUTES * 60_000).toISOString(),
  ]));
}

/** What healing a point costs. Dr. Tanaka charges the people she trusts half. */
const pointPrice = async (db: D1Database, characterId: string) => ((await hasPerk(db, characterId, 'TANAKA')) ? 0.5 : 1);

/** Health after the free part of first aid. */
const freeHealth = (hp: number, maxHp: number) => Math.max(hp, Math.floor(maxHp * FREE_HEALTH));

/** Everything the fights page shows. */
export async function getOverview(db: D1Database, characterId: string) {
  const [courier, active, ready, encounters, record, history, items, perPoint] = await Promise.all([
    loadCourier(db, characterId),
    activeFight(db, characterId),
    cooldowns(db, characterId),
    db.prepare("SELECT * FROM combat_encounters WHERE encounter_type = 'STREET' ORDER BY difficulty_rating, cred_reward")
      .all<EncounterRow>(),
    db.prepare(
      `SELECT COUNT(CASE WHEN outcome = 'VICTORY' THEN 1 END) AS wins, COUNT(CASE WHEN outcome = 'DEFEAT' THEN 1 END) AS losses,
              COUNT(CASE WHEN outcome = 'RETREAT' THEN 1 END) AS escapes, COALESCE(SUM(enemies_defeated), 0) AS dropped
       FROM combat_instances WHERE character_id = ? AND ended_at IS NOT NULL`
    ).bind(characterId).first<{ wins: number; losses: number; escapes: number; dropped: number }>(),
    db.prepare(
      `SELECT ci.id, ce.name, ci.outcome, ci.rounds_elapsed AS rounds, ci.damage_dealt_by_player AS dealt,
              ci.damage_taken_by_player AS taken, ci.ended_at AS endedAt
       FROM combat_instances ci JOIN combat_encounters ce ON ce.id = ci.encounter_id
       WHERE ci.character_id = ? AND ci.ended_at IS NOT NULL ORDER BY ci.ended_at DESC LIMIT 5`
    ).bind(characterId).all(),
    healingItems(db, characterId),
    pointPrice(db, characterId),
  ]);

  return {
    active: active ? await describeFight(db, active) : null,
    courier: {
      hp: courier.hp,
      maxHp: courier.maxHp,
      tier: courier.tier,
      credits: courier.credits,
      armor: courier.fighter.armor,
      weapons: courier.fighter.weapons,
      ability: courier.ability ?? null,
      bonus: courier.fighter.bonus,
    },
    patchUp: { price: courier.hp >= courier.maxHp ? 0 : Math.ceil((courier.maxHp - freeHealth(courier.hp, courier.maxHp)) * perPoint) },
    items,
    encounters: encounters.results.map((e) => ({
      id: e.id,
      name: e.name,
      description: e.description,
      tier: e.difficulty_rating,
      xp: e.xp_reward,
      credits: e.cred_reward,
      canFlee: e.retreat_possible === 1,
      enemies: (JSON.parse(e.enemy_spawn_groups) as Array<{ type: string; count: number }>)
        .map(({ type, count }) => ({ name: ENEMIES[type]?.name ?? type, count })),
      readyAt: ready.get(e.id) ?? null,
      locked: courier.tier < e.difficulty_rating,
    })),
    record,
    history: history.results,
  };
}

/** Heal outside a fight. Heals as far as the courier can pay for. */
export async function patchUp(db: D1Database, characterId: string) {
  if (await isFighting(db, characterId)) throw new FightError('IN_COMBAT', 'Not in the middle of a fight', 409);
  const [{ hp, maxHp, credits }, perPoint] = await Promise.all([loadCourier(db, characterId), pointPrice(db, characterId)]);
  if (hp >= maxHp) throw new FightError('NOT_HURT', 'You are already at full health');

  const free = freeHealth(hp, maxHp);
  const health = Math.min(maxHp, free + Math.floor(Math.max(credits, 0) / perPoint));
  const price = Math.ceil((health - free) * perPoint);
  if (health === hp) throw new FightError('INSUFFICIENT_FUNDS', `First aid is free up to half health. More costs ${perPoint} credits a point.`);

  // Both only happen if the health is still what the price was based on
  const unchanged = { sql: '(SELECT current_health FROM characters WHERE id = ?) = ?', params: [characterId, hp] };
  const charge = [
    db.prepare(
      `UPDATE character_finances
       SET primary_currency_balance = MAX(0, primary_currency_balance - ?),
           total_spent_career = total_spent_career + ?, updated_at = datetime('now')
       WHERE character_id = ? AND ${unchanged.sql}`
    ).bind(price, price, characterId, ...unchanged.params),
    ledgerStatement(db, { characterId, type: 'MEDICAL', change: -price, description: 'First aid' }, unchanged),
  ];
  const results = await db.batch([
    ...(price > 0 ? charge : []),
    db.prepare(`UPDATE characters SET current_health = ?, updated_at = datetime('now') WHERE id = ? AND current_health = ?`)
      .bind(health, characterId, hp),
  ]);
  if (results[results.length - 1]!.meta.changes === 0) throw new FightError('CHANGED', 'Your health just changed. Try again.', 409);
  return { hp: health, maxHp, price };
}
