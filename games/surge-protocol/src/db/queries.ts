/**
 * Surge Protocol - Database Query Utilities
 *
 * Type-safe query helpers for D1 database operations.
 * All queries use parameterized statements to prevent SQL injection.
 */

// import { nanoid } from 'nanoid';
import type {
  Character,
  CharacterAttribute,
  RatingComponents,
  MissionDefinition,
  CharacterMission,
  Faction,
  CharacterReputation,
  CharacterInventory,
  MissionStatus,
  ReputationTier,
} from './types';
import { getReputationTier, MAX_REPUTATION, MIN_REPUTATION, tierSql } from '../game/factions';

// =============================================================================
// TRANSACTION HELPER
// =============================================================================

/**
 * Execute multiple statements in a batch (transaction-like).
 * D1 executes batched statements atomically.
 */
export async function batch(
  db: D1Database,
  statements: D1PreparedStatement[]
): Promise<D1Result[]> {
  return db.batch(statements);
}

/**
 * Generate a new ID for database records.
 */
export function generateId(): string {
  return crypto.randomUUID();
}

// =============================================================================
// CHARACTER QUERIES
// =============================================================================

/**
 * Get a character by ID.
 */
export async function getCharacter(
  db: D1Database,
  characterId: string
): Promise<Character | null> {
  return db
    .prepare('SELECT * FROM characters WHERE id = ?')
    .bind(characterId)
    .first<Character>();
}

/**
 * Get a character by player ID.
 */
export async function getCharacterByPlayer(
  db: D1Database,
  playerId: string
): Promise<Character | null> {
  return db
    .prepare('SELECT * FROM characters WHERE player_id = ? AND is_active = 1')
    .bind(playerId)
    .first<Character>();
}

/**
 * Get a character by handle (unique username).
 */
export async function getCharacterByHandle(
  db: D1Database,
  handle: string
): Promise<Character | null> {
  return db
    .prepare('SELECT * FROM characters WHERE handle = ?')
    .bind(handle)
    .first<Character>();
}

/** Credits a new courier starts with. */
export const STARTING_CREDITS = 250;

/** Company bike lent to every new courier; missions need a vehicle. */
const STARTER_VEHICLE_ID = 'veh_bike_courier';

/** Every new courier can at least steer the bike. */
const STARTER_SKILL_CODE = 'DRIVING';

/**
 * Create a new character with attributes, a bank account and a company bike.
 * Everything is written in one batch, so a failure leaves nothing behind.
 */
export async function createCharacter(
  db: D1Database,
  data: {
    playerId: string;
    legalName: string;
    streetName?: string;
    handle?: string;
    sex?: string;
    age?: number;
    currentLocationId?: string;
    /** Values by attribute_definitions.id */
    attributes?: Array<{ attributeId: string; value: number }>;
  }
): Promise<string> {
  const id = generateId();
  const omnideliverId = `OD-${crypto.randomUUID().toUpperCase()}`;

  const [bike, skill] = await Promise.all([
    db
      .prepare('SELECT id, fuel_capacity, max_hull_points FROM vehicle_definitions WHERE id = ?')
      .bind(STARTER_VEHICLE_ID)
      .first<{ id: string; fuel_capacity: number; max_hull_points: number }>(),
    db
      .prepare('SELECT id FROM skill_definitions WHERE code = ?')
      .bind(STARTER_SKILL_CODE)
      .first<{ id: string }>(),
  ]);

  const statements = [
    db
      .prepare(
        `INSERT INTO characters (
          id, player_id, legal_name, street_name, handle,
          sex, age, omnideliver_id, employee_since, current_location_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?)`
      )
      .bind(
        id,
        data.playerId,
        data.legalName,
        data.streetName ?? null,
        data.handle ?? null,
        data.sex ?? null,
        data.age ?? null,
        omnideliverId,
        data.currentLocationId ?? null
      ),
    db
      .prepare('INSERT INTO rating_components (id, character_id) VALUES (?, ?)')
      .bind(generateId(), id),
    db
      .prepare(
        'INSERT INTO character_finances (id, character_id, primary_currency_balance) VALUES (?, ?, ?)'
      )
      .bind(generateId(), id, STARTING_CREDITS),
    ...(data.attributes ?? []).map(({ attributeId, value }) =>
      db
        .prepare(
          `INSERT INTO character_attributes (id, character_id, attribute_id, base_value, current_value)
           VALUES (?, ?, ?, ?, ?)`
        )
        .bind(generateId(), id, attributeId, value, value)
    ),
  ];

  if (skill) {
    statements.push(
      db
        .prepare(
          'INSERT INTO character_skills (id, character_id, skill_id, current_level) VALUES (?, ?, ?, 1)'
        )
        .bind(generateId(), id, skill.id)
    );
  }

  if (bike) {
    const vehicleId = generateId();
    statements.push(
      db
        .prepare(
          `INSERT INTO character_vehicles (
            id, character_id, vehicle_definition_id, current_fuel, current_hull_points,
            ownership_type, owned_outright, corporate_issued, corporate_tracked
          ) VALUES (?, ?, ?, ?, ?, 'CORPORATE', 0, 1, 1)`
        )
        .bind(vehicleId, id, bike.id, bike.fuel_capacity, bike.max_hull_points),
      db.prepare('UPDATE characters SET active_vehicle_id = ? WHERE id = ?').bind(vehicleId, id)
    );
  }

  await db.batch(statements);
  return id;
}

/**
 * Update character location.
 */
export async function updateCharacterLocation(
  db: D1Database,
  characterId: string,
  locationId: string
): Promise<void> {
  await db
    .prepare(
      `UPDATE characters
       SET current_location_id = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(locationId, characterId)
    .run();
}

/**
 * Update character health.
 */
export async function updateCharacterHealth(
  db: D1Database,
  characterId: string,
  currentHealth: number
): Promise<void> {
  await db
    .prepare(
      `UPDATE characters
       SET current_health = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(currentHealth, characterId)
    .run();
}

/**
 * Update character humanity.
 */
export async function updateCharacterHumanity(
  db: D1Database,
  characterId: string,
  currentHumanity: number
): Promise<void> {
  await db
    .prepare(
      `UPDATE characters
       SET current_humanity = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(currentHumanity, characterId)
    .run();
}

/**
 * Update character rating and delivery stats.
 */
export async function updateCharacterRating(
  db: D1Database,
  characterId: string,
  rating: number,
  deliveryResult: 'perfect' | 'completed' | 'failed'
): Promise<void> {
  const perfectIncrement = deliveryResult === 'perfect' ? 1 : 0;
  const failedIncrement = deliveryResult === 'failed' ? 1 : 0;

  await db
    .prepare(
      `UPDATE characters
       SET carrier_rating = ?,
           rating_visible = ?,
           total_deliveries = total_deliveries + 1,
           perfect_deliveries = perfect_deliveries + ?,
           failed_deliveries = failed_deliveries + ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(rating, rating, perfectIncrement, failedIncrement, characterId)
    .run();
}

/**
 * Update character XP and check for tier up.
 */
export async function addCharacterXP(
  db: D1Database,
  characterId: string,
  xpAmount: number
): Promise<{ newXP: number; tierUp: boolean; newTier: number }> {
  const character = await getCharacter(db, characterId);
  if (!character) {
    throw new Error(`Character ${characterId} not found`);
  }

  const newXP = character.current_xp + xpAmount;
  const newLifetimeXP = character.lifetime_xp + xpAmount;

  // Check tier thresholds (simplified - should use tier_definitions table)
  const tierThresholds = [0, 100, 250, 500, 1000, 2000, 4000, 8000, 16000, 32000];
  const earnedTier = tierThresholds.filter((threshold) => newLifetimeXP >= threshold).length;
  const newTier = Math.max(character.current_tier, earnedTier); // never demote

  const tierUp = newTier > character.current_tier;

  await db
    .prepare(
      `UPDATE characters
       SET current_xp = ?,
           lifetime_xp = ?,
           current_tier = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(newXP, newLifetimeXP, newTier, characterId)
    .run();

  return { newXP, tierUp, newTier };
}

// =============================================================================
// ATTRIBUTE QUERIES
// =============================================================================

/**
 * Get all attributes for a character.
 */
export async function getCharacterAttributes(
  db: D1Database,
  characterId: string
): Promise<CharacterAttribute[]> {
  const result = await db
    .prepare(
      `SELECT ca.*, ad.code as attribute_code, ad.name as attribute_name
       FROM character_attributes ca
       JOIN attribute_definitions ad ON ca.attribute_id = ad.id
       WHERE ca.character_id = ?`
    )
    .bind(characterId)
    .all<CharacterAttribute & { attribute_code: string; attribute_name: string }>();

  return result.results;
}

/**
 * Get effective attribute value (base + all bonuses).
 */
export async function getEffectiveAttribute(
  db: D1Database,
  characterId: string,
  attributeCode: string
): Promise<number> {
  const result = await db
    .prepare(
      `SELECT ca.current_value + ca.bonus_from_augments + ca.bonus_from_items +
              ca.bonus_from_conditions + ca.temporary_modifier as effective_value
       FROM character_attributes ca
       JOIN attribute_definitions ad ON ca.attribute_id = ad.id
       WHERE ca.character_id = ? AND ad.code = ?`
    )
    .bind(characterId, attributeCode)
    .first<{ effective_value: number }>();

  return result?.effective_value ?? 5; // Default attribute value
}

// =============================================================================
// MISSION QUERIES
// =============================================================================

/** mission_definitions columns under the names the API uses. */
const MISSION_COLUMNS = `*,
              tier_requirement as tier_minimum,
              base_pay as base_credits,
              xp_reward as base_xp`;

/**
 * Get a mission definition by ID.
 */
export async function getMission(
  db: D1Database,
  missionId: string
): Promise<MissionDefinition | null> {
  return db
    .prepare(`SELECT ${MISSION_COLUMNS} FROM mission_definitions WHERE id = ?`)
    .bind(missionId)
    .first<MissionDefinition>();
}

/**
 * Get available missions for a character's tier.
 */
export async function getAvailableMissions(
  db: D1Database,
  tier: number,
  _rating: number,
  limit: number = 50
): Promise<MissionDefinition[]> {
  const result = await db
    .prepare(
      `SELECT ${MISSION_COLUMNS}
       FROM mission_definitions
       WHERE tier_requirement <= ?
       AND is_repeatable = 1
       ORDER BY base_pay DESC
       LIMIT ?`
    )
    .bind(tier, limit)
    .all<MissionDefinition>();

  return result.results;
}

/**
 * Get a character's active mission.
 */
export async function getActiveMission(
  db: D1Database,
  characterId: string
): Promise<CharacterMission | null> {
  return db
    .prepare(
      `SELECT * FROM character_missions
       WHERE character_id = ? AND status IN ('ACCEPTED', 'IN_PROGRESS')
       ORDER BY accepted_at DESC
       LIMIT 1`
    )
    .bind(characterId)
    .first<CharacterMission>();
}

/**
 * Start a mission run: the run itself, its checkpoints (copied from
 * mission_objectives), and the log entry, in one batch.
 */
export async function createMissionInstance(
  db: D1Database,
  data: {
    missionId: string;
    characterId: string;
    timeLimit: number;
    state: Record<string, unknown>;
  }
): Promise<string> {
  const id = generateId();
  const now = new Date();
  const deadline = new Date(now.getTime() + data.timeLimit * 60_000);

  const objectives = await db
    .prepare(
      `SELECT sequence_order, objective_type, title, description, completion_conditions, is_optional
       FROM mission_objectives
       WHERE mission_definition_id = ?
       ORDER BY sequence_order ASC`
    )
    .bind(data.missionId)
    .all<{
      sequence_order: number;
      objective_type: string;
      title: string;
      description: string | null;
      completion_conditions: string | null;
      is_optional: number;
    }>();

  await db.batch([
    db
      .prepare(
        `INSERT INTO character_missions (
          id, mission_definition_id, character_id, status, accepted_at, started_at,
          time_limit_minutes, deadline, current_state, cargo_current_condition
        ) VALUES (?, ?, ?, 'IN_PROGRESS', ?, ?, ?, ?, ?, 100)`
      )
      .bind(
        id,
        data.missionId,
        data.characterId,
        now.toISOString(),
        now.toISOString(),
        data.timeLimit,
        deadline.toISOString(),
        JSON.stringify(data.state)
      ),
    ...objectives.results.map((o) =>
      db
        .prepare(
          `INSERT INTO mission_checkpoints (
            id, mission_instance_id, sequence_order, checkpoint_type, title, description,
            checkpoint_data, is_optional, is_completed
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
        )
        .bind(
          generateId(),
          id,
          o.sequence_order,
          o.objective_type,
          o.title,
          o.description,
          o.completion_conditions,
          o.is_optional ?? 0
        )
    ),
    db
      .prepare(
        `INSERT INTO mission_log (id, mission_instance_id, event_type, event_data, created_at)
         VALUES (?, ?, 'MISSION_STARTED', ?, datetime('now'))`
      )
      .bind(
        generateId(),
        id,
        JSON.stringify({ missionId: data.missionId, characterId: data.characterId })
      ),
    db
      .prepare('UPDATE rating_components SET missions_accepted = missions_accepted + 1 WHERE character_id = ?')
      .bind(data.characterId),
  ]);

  return id;
}

/**
 * Update mission status.
 */
export async function updateMissionStatus(
  db: D1Database,
  missionInstanceId: string,
  status: MissionStatus,
  result?: {
    rating?: number;
    creditsEarned?: number;
    xpEarned?: number;
  }
): Promise<void> {
  const completedAt = ['COMPLETED', 'FAILED', 'ABANDONED'].includes(status)
    ? "datetime('now')"
    : 'NULL';

  await db
    .prepare(
      `UPDATE character_missions
       SET status = ?,
           completed_at = ${completedAt},
           final_rating = COALESCE(?, final_rating),
           credits_earned = COALESCE(?, credits_earned),
           xp_earned = COALESCE(?, xp_earned),
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
      status,
      result?.rating ?? null,
      result?.creditsEarned ?? null,
      result?.xpEarned ?? null,
      missionInstanceId
    )
    .run();
}

// =============================================================================
// FACTION QUERIES
// =============================================================================

/**
 * Get all factions.
 */
export async function getAllFactions(db: D1Database): Promise<Faction[]> {
  const result = await db.prepare('SELECT * FROM factions').all<Faction>();
  return result.results;
}

/**
 * Get character's reputation with a faction.
 */
export async function getFactionReputation(
  db: D1Database,
  characterId: string,
  factionId: string
): Promise<CharacterReputation | null> {
  return db
    .prepare(
      `SELECT * FROM character_reputations
       WHERE character_id = ? AND faction_id = ?`
    )
    .bind(characterId, factionId)
    .first<CharacterReputation>();
}

/**
 * The statement that changes a character's reputation, for use in a batch.
 * `guard` is a SQL condition: nothing changes unless it holds.
 */
export function reputationStatement(
  db: D1Database,
  characterId: string,
  factionId: string,
  change: number,
  guard: { sql: string; params: string[] } = { sql: '1 = 1', params: [] }
): D1PreparedStatement {
  const updated = `MAX(${MIN_REPUTATION}, MIN(${MAX_REPUTATION}, current_value + excluded.current_value))`;
  return db
    .prepare(
      `INSERT INTO character_reputations
         (id, character_id, faction_id, current_value, displayed_value, current_tier,
          peak_value, lowest_value, total_gained, total_lost, last_change)
       SELECT id, character_id, faction_id, v, v, ${tierSql('v')},
              MAX(0, v), MIN(0, v), MAX(0, v), MAX(0, -v), datetime('now')
       FROM (SELECT ? AS id, ? AS character_id, ? AS faction_id, ? AS v)
       WHERE ${guard.sql}
       ON CONFLICT(character_id, faction_id) DO UPDATE SET
         current_value = ${updated},
         displayed_value = ${updated},
         current_tier = ${tierSql(updated)},
         peak_value = MAX(peak_value, ${updated}),
         lowest_value = MIN(lowest_value, ${updated}),
         total_gained = total_gained + excluded.total_gained,
         total_lost = total_lost + excluded.total_lost,
         last_change = excluded.last_change,
         updated_at = excluded.last_change`
    )
    .bind(generateId(), characterId, factionId, change, ...guard.params);
}

/** Change a character's reputation with a faction. */
export async function updateFactionReputation(
  db: D1Database,
  characterId: string,
  factionId: string,
  change: number
): Promise<{ newValue: number; newTier: ReputationTier }> {
  await reputationStatement(db, characterId, factionId, change).run();
  const rep = await getFactionReputation(db, characterId, factionId);
  const newValue = rep?.current_value ?? 0;
  return { newValue, newTier: getReputationTier(newValue) };
}

// =============================================================================
// INVENTORY QUERIES
// =============================================================================

/**
 * Get character's inventory.
 */
export async function getCharacterInventory(
  db: D1Database,
  characterId: string
): Promise<CharacterInventory[]> {
  const result = await db
    .prepare(
      `SELECT ci.*,
              ci.item_definition_id as item_id,
              ci.equipped_slot IS NOT NULL as is_equipped,
              id.name as item_name, id.description as item_description,
              id.item_type, id.rarity, id.weight_kg, id.base_price,
              id.max_stack_size, id.has_durability, id.max_durability
       FROM character_inventory ci
       JOIN item_definitions id ON ci.item_definition_id = id.id
       WHERE ci.character_id = ?
       ORDER BY is_equipped DESC, id.item_type, id.name`
    )
    .bind(characterId)
    .all<CharacterInventory & { item_name: string; item_type: string; rarity: string }>();

  return result.results;
}

/**
 * Add item to inventory.
 */
export async function addToInventory(
  db: D1Database,
  characterId: string,
  itemId: string,
  quantity: number = 1,
  acquiredFrom?: string
): Promise<string> {
  // Check if item already exists in inventory
  const existing = await db
    .prepare(
      `SELECT id, quantity FROM character_inventory
       WHERE character_id = ? AND item_id = ? AND is_equipped = 0`
    )
    .bind(characterId, itemId)
    .first<{ id: string; quantity: number }>();

  if (existing) {
    // Stack the item
    await db
      .prepare(
        `UPDATE character_inventory
         SET quantity = quantity + ?, updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(quantity, existing.id)
      .run();
    return existing.id;
  }

  // Add new inventory entry
  const id = generateId();
  await db
    .prepare(
      `INSERT INTO character_inventory (
        id, character_id, item_id, quantity, acquired_from, acquired_at
      ) VALUES (?, ?, ?, ?, ?, datetime('now'))`
    )
    .bind(id, characterId, itemId, quantity, acquiredFrom ?? null)
    .run();

  return id;
}

/**
 * Remove item from inventory.
 */
export async function removeFromInventory(
  db: D1Database,
  inventoryId: string,
  quantity: number = 1
): Promise<boolean> {
  const item = await db
    .prepare('SELECT quantity FROM character_inventory WHERE id = ?')
    .bind(inventoryId)
    .first<{ quantity: number }>();

  if (!item) return false;

  if (item.quantity <= quantity) {
    // Remove entirely
    await db
      .prepare('DELETE FROM character_inventory WHERE id = ?')
      .bind(inventoryId)
      .run();
  } else {
    // Reduce quantity
    await db
      .prepare(
        `UPDATE character_inventory
         SET quantity = quantity - ?, updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(quantity, inventoryId)
      .run();
  }

  return true;
}

// =============================================================================
// RATING COMPONENT QUERIES
// =============================================================================

/**
 * Get rating components for a character.
 */
export async function getRatingComponents(
  db: D1Database,
  characterId: string
): Promise<RatingComponents | null> {
  return db
    .prepare('SELECT * FROM rating_components WHERE character_id = ?')
    .bind(characterId)
    .first<RatingComponents>();
}

/**
 * Update rating components after mission completion.
 */
export async function updateRatingComponents(
  db: D1Database,
  characterId: string,
  updates: Partial<{
    lateDelivery: boolean;
    packageDamaged: boolean;
    expressCompleted: boolean;
    missionCompleted: boolean;
    missionAbandoned: boolean;
    customerRating: 1 | 2 | 3 | 4 | 5;
  }>
): Promise<void> {
  const setClauses: string[] = ["updated_at = datetime('now')"];
  const values: (number | string)[] = [];

  if (updates.lateDelivery) {
    setClauses.push('late_deliveries = late_deliveries + 1');
  }
  if (updates.packageDamaged) {
    setClauses.push('packages_damaged = packages_damaged + 1');
  }
  if (updates.expressCompleted) {
    setClauses.push('express_deliveries_completed = express_deliveries_completed + 1');
  }
  if (updates.missionCompleted) {
    setClauses.push('missions_completed = missions_completed + 1');
    setClauses.push('consecutive_completions = consecutive_completions + 1');
  }
  if (updates.missionAbandoned) {
    setClauses.push('missions_abandoned = missions_abandoned + 1');
    setClauses.push('consecutive_completions = 0');
  }
  if (updates.customerRating === 5) {
    setClauses.push('five_star_ratings = five_star_ratings + 1');
  }
  if (updates.customerRating === 1) {
    setClauses.push('one_star_ratings = one_star_ratings + 1');
  }

  values.push(characterId);

  await db
    .prepare(
      `UPDATE rating_components SET ${setClauses.join(', ')} WHERE character_id = ?`
    )
    .bind(...values)
    .run();
}

// =============================================================================
// LEADERBOARD QUERIES
// =============================================================================

/**
 * Get top carriers by rating.
 */
export async function getTopCarriers(
  db: D1Database,
  limit: number = 10
): Promise<Array<{ handle: string; carrier_rating: number; total_deliveries: number }>> {
  const result = await db
    .prepare(
      `SELECT handle, carrier_rating, total_deliveries
       FROM characters
       WHERE is_active = 1 AND handle IS NOT NULL
       ORDER BY carrier_rating DESC
       LIMIT ?`
    )
    .bind(limit)
    .all<{ handle: string; carrier_rating: number; total_deliveries: number }>();

  return result.results;
}

// =============================================================================
// COMBAT QUERIES
// =============================================================================

/** Combat attributes for a character */
export interface CharacterCombatData {
  id: string;
  name: string;
  currentHealth: number;
  maxHealth: number;
  currentTier: number;
  attributes: {
    PWR: number;
    AGI: number;
    END: number;
    VEL: number;
    PRC: number;
  };
  skills: {
    melee: number;
    firearms: number;
  };
  equippedWeapon: {
    id: string;
    name: string;
    type: 'MELEE' | 'RANGED';
    baseDamage: string;
    attackMod: number;
  } | null;
  equippedArmor: {
    id: string;
    name: string;
    value: number;
    agiPenalty: number;
  } | null;
  items?: Array<{ id: string; name: string; description?: string; quantity: number }>;
  abilities?: Array<{ id: string; name: string; description?: string; apCost?: number }>;
}

/**
 * Get character's combat-relevant data.
 */
export async function getCharacterCombatData(
  db: D1Database,
  characterId: string
): Promise<CharacterCombatData | null> {
  // Get base character data
  const character = await db
    .prepare(
      `SELECT id, street_name, legal_name, current_health, max_health, current_tier
       FROM characters WHERE id = ?`
    )
    .bind(characterId)
    .first<{
      id: string;
      street_name: string | null;
      legal_name: string;
      current_health: number;
      max_health: number;
      current_tier: number;
    }>();

  if (!character) return null;

  // Get attributes
  const attributes = await db
    .prepare(
      `SELECT ad.code, ca.current_value + ca.bonus_from_augments + ca.bonus_from_items +
              ca.bonus_from_conditions + ca.temporary_modifier as value
       FROM character_attributes ca
       JOIN attribute_definitions ad ON ca.attribute_id = ad.id
       WHERE ca.character_id = ? AND ad.code IN ('PWR', 'AGI', 'END', 'VEL', 'PRC')`
    )
    .bind(characterId)
    .all<{ code: string; value: number }>();

  const attrMap: Record<string, number> = {};
  for (const attr of attributes.results) {
    attrMap[attr.code] = attr.value;
  }

  // Get combat skills
  const skills = await db
    .prepare(
      `SELECT sd.code, cs.current_level
       FROM character_skills cs
       JOIN skill_definitions sd ON cs.skill_id = sd.id
       WHERE cs.character_id = ? AND sd.code IN ('melee_combat', 'firearms')`
    )
    .bind(characterId)
    .all<{ code: string; current_level: number }>();

  const skillMap: Record<string, number> = { melee: 0, firearms: 0 };
  for (const skill of skills.results) {
    if (skill.code === 'melee_combat') skillMap.melee = skill.current_level;
    if (skill.code === 'firearms') skillMap.firearms = skill.current_level;
  }

  // Get equipped weapon
  const weapon = await db
    .prepare(
      `SELECT id.id, id.name, id.item_type, id.base_value,
              COALESCE(json_extract(id.properties, '$.damage'), '1d6') as damage,
              COALESCE(json_extract(id.properties, '$.attackMod'), 0) as attackMod
       FROM character_inventory ci
       JOIN item_definitions id ON ci.item_id = id.id
       WHERE ci.character_id = ? AND ci.is_equipped = 1
       AND id.item_type IN ('WEAPON_MELEE', 'WEAPON_RANGED')
       LIMIT 1`
    )
    .bind(characterId)
    .first<{
      id: string;
      name: string;
      item_type: string;
      base_value: number;
      damage: string;
      attackMod: number;
    }>();

  // Get equipped armor
  const armor = await db
    .prepare(
      `SELECT id.id, id.name,
              COALESCE(json_extract(id.properties, '$.armorValue'), 0) as armorValue,
              COALESCE(json_extract(id.properties, '$.agiPenalty'), 0) as agiPenalty
       FROM character_inventory ci
       JOIN item_definitions id ON ci.item_id = id.id
       WHERE ci.character_id = ? AND ci.is_equipped = 1
       AND id.item_type = 'ARMOR'
       LIMIT 1`
    )
    .bind(characterId)
    .first<{
      id: string;
      name: string;
      armorValue: number;
      agiPenalty: number;
    }>();

  return {
    id: character.id,
    name: character.street_name || character.legal_name,
    currentHealth: character.current_health ?? character.max_health ?? 30,
    maxHealth: character.max_health ?? 30,
    currentTier: character.current_tier,
    attributes: {
      PWR: attrMap.PWR ?? 10,
      AGI: attrMap.AGI ?? 10,
      END: attrMap.END ?? 10,
      VEL: attrMap.VEL ?? 10,
      PRC: attrMap.PRC ?? 10,
    },
    skills: skillMap as { melee: number; firearms: number },
    equippedWeapon: weapon
      ? {
        id: weapon.id,
        name: weapon.name,
        type: weapon.item_type === 'WEAPON_MELEE' ? 'MELEE' : 'RANGED',
        baseDamage: weapon.damage,
        attackMod: weapon.attackMod,
      }
      : null,
    equippedArmor: armor
      ? {
        id: armor.id,
        name: armor.name,
        value: armor.armorValue,
        agiPenalty: armor.agiPenalty,
      }
      : null,
    items: (await db
      .prepare(
        `SELECT id.id, id.name, ci.quantity, id.description
         FROM character_inventory ci
         JOIN item_definitions id ON ci.item_id = id.id
         WHERE ci.character_id = ? AND id.item_type = 'CONSUMABLE'
         ORDER BY id.name ASC`
      )
      .bind(characterId)
      .all<{ id: string; name: string; quantity: number; description: string | null }>()).results.map(i => ({
        id: i.id,
        name: i.name,
        description: i.description || undefined,
        quantity: i.quantity
      })),
    abilities: [
      { id: 'ab_tactical_reload', name: 'Tactical Reload', description: 'Instantly reload weapon.', apCost: 1 },
      { id: 'ab_precision_shot', name: 'Precision Shot', description: 'Attack with +2 accuracy.', apCost: 2 }
    ],
  };
}

/** NPC combat data from definitions */
export interface NPCCombatData {
  id: string;
  code: string;
  name: string;
  threatLevel: number;
  combatStyle: string | null;
  skills: Record<string, number>;
  equipment: Array<{ type: string; name: string; stats: Record<string, unknown> }>;
}

/**
 * Get NPC definition for combat.
 */
export async function getNPCCombatData(
  db: D1Database,
  npcCode: string
): Promise<NPCCombatData | null> {
  const npc = await db
    .prepare(
      `SELECT id, code, name, threat_level, combat_style, skills, typical_equipment
       FROM npc_definitions
       WHERE code = ? AND combat_capable = 1`
    )
    .bind(npcCode)
    .first<{
      id: string;
      code: string;
      name: string;
      threat_level: number;
      combat_style: string | null;
      skills: string | null;
      typical_equipment: string | null;
    }>();

  if (!npc) return null;

  return {
    id: npc.id,
    code: npc.code,
    name: npc.name,
    threatLevel: npc.threat_level,
    combatStyle: npc.combat_style,
    skills: npc.skills ? JSON.parse(npc.skills) : {},
    equipment: npc.typical_equipment ? JSON.parse(npc.typical_equipment) : [],
  };
}

/** Weapon subtype union */
type WeaponSubtype = 'LIGHT_PISTOL' | 'HEAVY_PISTOL' | 'SMG' | 'ASSAULT_RIFLE' | 'SHOTGUN' | 'SNIPER' | 'LIGHT_MELEE' | 'HEAVY_MELEE' | 'UNARMED';

/** Generated enemy combatant */
export interface GeneratedEnemy {
  id: string;
  name: string;
  attributes: { PWR: number; AGI: number; END: number; VEL: number; PRC: number };
  skills: { melee: number; firearms: number };
  hp: number;
  hpMax: number;
  armor: { id: string; name: string; value: number; agiPenalty: number; velPenalty: number } | null;
  weapon: {
    id: string;
    name: string;
    type: 'MELEE' | 'RANGED';
    subtype: WeaponSubtype;
    baseDamage: string;
    scalingAttribute: 'PWR' | 'VEL';
    scalingDivisor: number;
    attackMod: number;
  };
  cover: null;
  augmentBonuses: { initiative: number; attack: number; defense: number; damage: number };
  conditions: string[];
  position: { x: number; y: number };
}

/**
 * Generate a procedural enemy combatant based on mission tier.
 * Used when no specific NPC is defined for the encounter.
 */
export function generateProceduralEnemy(
  missionTier: number,
  enemyType: 'GANGER' | 'CORPORATE' | 'DRONE' | 'BEAST' | 'BOSS' = 'GANGER'
): GeneratedEnemy {
  // Base stats scale with tier
  const baseAttr = 8 + Math.floor(missionTier * 0.5);
  const baseSkill = Math.floor(missionTier * 0.8);
  const baseHP = 15 + missionTier * 5;

  // Enemy type modifiers
  const gangerNames = ['Street Punk', 'Gang Enforcer', 'Crew Lieutenant', 'Gang Boss'] as const;
  const corpNames = ['Security Guard', 'Corporate Soldier', 'Elite Operative', 'Black Ops Agent'] as const;
  const droneNames = ['Patrol Drone', 'Combat Drone', 'Hunter-Killer', 'Assault Platform'] as const;
  const beastNames = ['Cyber-Rat', 'Street Hound', 'Mutant Beast', 'Apex Predator'] as const;
  const bossNames = ['Gang Leader', 'Corporate Executive', 'Cyberpsycho', 'Legendary Fixer'] as const;

  const nameIndex = Math.min(Math.floor(missionTier / 3), 3);

  const typeConfigs = {
    GANGER: {
      name: gangerNames[nameIndex],
      attrMod: { PWR: 1, AGI: 0, END: 0, VEL: 0, PRC: -1 },
      weapon: { name: 'Street Iron', type: 'RANGED' as const, damage: '2d6', attackMod: 0, subtype: 'HEAVY_PISTOL' as const },
      armor: missionTier >= 3 ? { name: 'Leather Jacket', value: 1, agiPenalty: 0 } : null,
    },
    CORPORATE: {
      name: corpNames[nameIndex],
      attrMod: { PWR: 0, AGI: 1, END: 0, VEL: 1, PRC: 1 },
      weapon: { name: 'Militech Sidearm', type: 'RANGED' as const, damage: '2d6+1', attackMod: 1, subtype: 'HEAVY_PISTOL' as const },
      armor: { name: 'Corporate Armor', value: 2 + Math.floor(missionTier / 3), agiPenalty: 1 },
    },
    DRONE: {
      name: droneNames[nameIndex],
      attrMod: { PWR: 2, AGI: -1, END: 2, VEL: 0, PRC: 2 },
      weapon: { name: 'Integrated Weapon', type: 'RANGED' as const, damage: '2d6+2', attackMod: 2, subtype: 'SMG' as const },
      armor: { name: 'Armor Plating', value: 3 + Math.floor(missionTier / 2), agiPenalty: 0 },
    },
    BEAST: {
      name: beastNames[nameIndex],
      attrMod: { PWR: 2, AGI: 2, END: 1, VEL: 1, PRC: 0 },
      weapon: { name: 'Claws/Fangs', type: 'MELEE' as const, damage: '2d6+1', attackMod: 1, subtype: 'UNARMED' as const },
      armor: null,
    },
    BOSS: {
      name: bossNames[nameIndex],
      attrMod: { PWR: 2, AGI: 2, END: 2, VEL: 2, PRC: 2 },
      weapon: { name: 'Custom Weapon', type: 'RANGED' as const, damage: '3d6', attackMod: 2, subtype: 'ASSAULT_RIFLE' as const },
      armor: { name: 'Heavy Armor', value: 4 + Math.floor(missionTier / 2), agiPenalty: 2 },
    },
  };

  const config = typeConfigs[enemyType];
  const enemyId = `enemy_${enemyType.toLowerCase()}_${generateId()}`;
  const enemyName = config.name ?? 'Unknown Enemy';

  const attributes = {
    PWR: baseAttr + config.attrMod.PWR,
    AGI: baseAttr + config.attrMod.AGI,
    END: baseAttr + config.attrMod.END,
    VEL: baseAttr + config.attrMod.VEL,
    PRC: baseAttr + config.attrMod.PRC,
  };

  const hpMax = baseHP + (enemyType === 'BOSS' ? missionTier * 10 : 0);

  return {
    id: enemyId,
    name: enemyName,
    attributes,
    skills: {
      melee: baseSkill + (config.weapon.type === 'MELEE' ? 2 : 0),
      firearms: baseSkill + (config.weapon.type === 'RANGED' ? 2 : 0),
    },
    hp: hpMax,
    hpMax,
    armor: config.armor
      ? {
        id: `armor_${enemyId}`,
        name: config.armor.name,
        value: config.armor.value,
        agiPenalty: config.armor.agiPenalty,
        velPenalty: 0,
      }
      : null,
    weapon: {
      id: `weapon_${enemyId}`,
      name: config.weapon.name,
      type: config.weapon.type,
      subtype: config.weapon.subtype,
      baseDamage: config.weapon.damage,
      scalingAttribute: config.weapon.type === 'MELEE' ? 'PWR' : 'VEL',
      scalingDivisor: 2,
      attackMod: config.weapon.attackMod,
    },
    cover: null,
    augmentBonuses: {
      initiative: enemyType === 'BOSS' ? 2 : 0,
      attack: enemyType === 'BOSS' ? 1 : 0,
      defense: enemyType === 'DRONE' ? 1 : 0,
      damage: enemyType === 'BOSS' ? 1 : 0,
    },
    conditions: [],
    position: { x: 0, y: 0 },
  };
}

// =============================================================================
// SKILL CHECK QUERIES
// =============================================================================

/** Skill check data interface */
export interface SkillCheckData {
  skillCode: string;
  skillName: string;
  skillLevel: number;
  governingAttribute: {
    code: string;
    name: string;
    effectiveValue: number;
  } | null;
  attributeModifier: number;
  equipmentBonus: number;
  conditionPenalty: number;
  totalBonus: number;
}

/**
 * Get all data needed for a skill check.
 * Includes skill level, attribute modifier, equipment bonuses, and condition penalties.
 */
export async function getSkillCheckData(
  db: D1Database,
  characterId: string,
  skillCode: string
): Promise<SkillCheckData | null> {
  // Get skill definition with governing attribute
  const skillDef = await db
    .prepare(
      `SELECT sd.id as skill_id, sd.code, sd.name, sd.governing_attribute_id,
              ad.code as attr_code, ad.name as attr_name
       FROM skill_definitions sd
       LEFT JOIN attribute_definitions ad ON sd.governing_attribute_id = ad.id
       WHERE sd.code = ?`
    )
    .bind(skillCode)
    .first<{
      skill_id: string;
      code: string;
      name: string;
      governing_attribute_id: string | null;
      attr_code: string | null;
      attr_name: string | null;
    }>();

  if (!skillDef) {
    return null;
  }

  // Get character's skill level
  const charSkill = await db
    .prepare(
      `SELECT current_level FROM character_skills
       WHERE character_id = ? AND skill_id = ?`
    )
    .bind(characterId, skillDef.skill_id)
    .first<{ current_level: number }>();

  const skillLevel = charSkill?.current_level ?? 0;

  // Get governing attribute's effective value if one exists
  let attrValue = 10; // Default if no attribute
  let attrModifier = 0;

  if (skillDef.attr_code) {
    const attrResult = await db
      .prepare(
        `SELECT ca.current_value + ca.bonus_from_augments + ca.bonus_from_items +
                ca.bonus_from_conditions + ca.temporary_modifier as effective_value
         FROM character_attributes ca
         JOIN attribute_definitions ad ON ca.attribute_id = ad.id
         WHERE ca.character_id = ? AND ad.code = ?`
      )
      .bind(characterId, skillDef.attr_code)
      .first<{ effective_value: number }>();

    attrValue = attrResult?.effective_value ?? 10;
    // Calculate attribute modifier: floor((attr - 10) / 2)
    // e.g., 10 = +0, 12 = +1, 14 = +2, 8 = -1
    attrModifier = Math.floor((attrValue - 10) / 2);
  }

  // Get equipment bonuses for this skill from equipped items
  // Items store skill bonuses in passive_effects or equip_effects JSON
  const equippedItems = await db
    .prepare(
      `SELECT id.passive_effects, id.equip_effects
       FROM character_inventory ci
       JOIN item_definitions id ON ci.item_definition_id = id.id
       WHERE ci.character_id = ? AND ci.equipped_slot IS NOT NULL
       AND (id.passive_effects IS NOT NULL OR id.equip_effects IS NOT NULL)`
    )
    .bind(characterId)
    .all<{ passive_effects: string | null; equip_effects: string | null }>();

  let equipmentBonus = 0;
  for (const item of equippedItems.results) {
    // Check passive_effects
    if (item.passive_effects) {
      try {
        const effects = JSON.parse(item.passive_effects) as Record<string, unknown>;
        if (effects.skill_bonuses && typeof effects.skill_bonuses === 'object') {
          const bonuses = effects.skill_bonuses as Record<string, number>;
          if (bonuses[skillCode]) {
            equipmentBonus += bonuses[skillCode];
          }
        }
      } catch {
        // Invalid JSON, skip
      }
    }
    // Check equip_effects
    if (item.equip_effects) {
      try {
        const effects = JSON.parse(item.equip_effects) as Record<string, unknown>;
        if (effects.skill_bonuses && typeof effects.skill_bonuses === 'object') {
          const bonuses = effects.skill_bonuses as Record<string, number>;
          if (bonuses[skillCode]) {
            equipmentBonus += bonuses[skillCode];
          }
        }
      } catch {
        // Invalid JSON, skip
      }
    }
  }

  // Conditions have no per-skill modifiers in the schema; attribute changes from
  // conditions are already in effective_value above.
  const conditionPenalty = 0;

  // Calculate total bonus
  const totalBonus = skillLevel + attrModifier + equipmentBonus - conditionPenalty;

  return {
    skillCode: skillDef.code,
    skillName: skillDef.name,
    skillLevel,
    governingAttribute: skillDef.attr_code
      ? {
        code: skillDef.attr_code,
        name: skillDef.attr_name ?? skillDef.attr_code,
        effectiveValue: attrValue,
      }
      : null,
    attributeModifier: attrModifier,
    equipmentBonus,
    conditionPenalty,
    totalBonus,
  };
}
