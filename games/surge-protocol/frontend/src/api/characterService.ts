/**
 * Character Service - API layer for character operations
 *
 * Endpoints:
 * - POST /api/characters - Create character
 * - GET /api/characters - List characters
 * - GET /api/characters/:id - Get character details
 * - PATCH /api/characters/:id - Update character
 * - POST /api/characters/:id/select - Select active character
 * - GET /api/characters/:id/stats - Full stats
 * - GET /api/characters/:id/inventory - Inventory + finances
 * - GET /api/characters/:id/factions - Faction standings
 */

import { api } from './client';

// =============================================================================
// TYPES - Request/Response
// =============================================================================

export interface CreateCharacterRequest {
  legalName: string;
  streetName?: string;
  handle?: string;
  sex: string;
  age: number;
  /** Points by attribute code; see CreationOptions */
  attributes: Record<string, number>;
}

/** Rules for a new character */
export interface CreationOptions {
  attributes: Array<{
    code: string;
    name: string;
    description: string | null;
    base: number;
    min: number;
    max: number;
  }>;
  totalPoints: number;
  startingCredits: number;
  builds: Array<{
    code: string;
    name: string;
    description: string;
    attributes: Record<string, number>;
  }>;
}

export interface UpdateCharacterRequest {
  streetName?: string;
  handle?: string;
}

// =============================================================================
// TYPES - Response Data
// =============================================================================

export interface CharacterSummary {
  id: string;
  handle: string;
  current_tier: number;
  carrier_rating?: number;
  current_health?: number;
  max_health?: number;
  is_active?: boolean;
}

export interface CharacterDetail {
  id: string;
  user_id: string;
  legal_name: string;
  street_name?: string;
  handle: string;
  omnideliver_id: string;
  current_tier: number;
  carrier_rating: number;
  current_xp: number;
  current_health: number;
  max_health: number;
  current_humanity: number;
  max_humanity: number;
  is_active: boolean;
  is_dead: boolean;
  created_at: string;
  updated_at: string;
}

export interface CharacterStats {
  attributes: Record<string, number>;
  skills: Record<string, number>;
  rating?: {
    current: number;
    tier: number;
    totalDeliveries: number;
  };
  equipped?: EquippedItem[];
  conditions?: CharacterCondition[];
}

export interface EquippedItem {
  slot: string;
  itemId: string;
  itemName: string;
  itemType: string;
  rarity: string;
}

export interface CharacterCondition {
  id: string;
  conditionId: string;
  name: string;
  effectDescription: string;
  stackCount: number;
  isActive: boolean;
  expiresAt?: string;
}

export interface InventoryResponse {
  inventory: InventoryItem[];
  capacity: {
    used: number;
    max: number;
  };
  finances?: {
    credits: number;
    creditsLifetime: number;
    escrowHeld: number;
  };
}

export interface InventoryItem {
  id: string;
  itemId: string;
  name: string;
  description?: string;
  itemType: string;
  rarity: string;
  quantity: number;
  maxStack?: number;
  weight?: number;
  baseValue?: number;
  condition?: number;
  maxCondition?: number;
  isEquipped: boolean;
  equippedSlot?: string;
}

export interface FactionStanding {
  factionId: string;
  name: string;
  factionType: string;
  reputation: number;
  tier: string;
  isMember: boolean;
}

export interface SelectCharacterResponse {
  accessToken: string;
  character: {
    id: string;
  };
}

// =============================================================================
// TYPES - Raw backend rows (snake_case, as returned by src/api/character)
// =============================================================================

interface RawStats {
  attributes: Array<{ code: string; effective_value: number }>;
  skills: Array<{ code: string; current_level: number }>;
  equipped: Array<{
    equipped_slot: string;
    item_id: string;
    name: string;
    item_type: string;
    rarity: string;
  }>;
  conditions: Array<{
    id: string;
    condition_id: string;
    name: string;
    effect_description: string | null;
    current_stacks: number;
  }>;
}

interface RawInventoryItem {
  id: string;
  item_id: string;
  item_name: string;
  item_description: string | null;
  item_type: string;
  rarity: string;
  quantity: number;
  max_stack_size: number;
  weight_kg: number;
  base_price: number;
  has_durability: number;
  current_durability: number | null;
  max_durability: number;
  equipped_slot: string | null;
}

interface RawInventory {
  items: RawInventoryItem[];
  finances: {
    primary_currency_balance: number;
    total_earned_career: number;
  } | null;
}

interface RawStanding {
  faction_id: string;
  faction_name: string;
  faction_type: string;
  current_value: number;
  current_tier: string | null;
  is_member: number;
}

// The backend has no carry limit yet, so use the inventory store's default.
const DEFAULT_CARRY_CAPACITY = 100;

// =============================================================================
// SERVICE
// =============================================================================

export const characterService = {
  /** Attributes, point total and ready-made builds for the creation form */
  async getCreationOptions(): Promise<CreationOptions> {
    return api.get('/characters/creation-options');
  },

  /**
   * Create a new character (max 3 per user)
   */
  async create(data: CreateCharacterRequest): Promise<{ character: CharacterSummary }> {
    return api.post('/characters', data);
  },

  /**
   * List all characters for current user
   */
  async list(): Promise<{ characters: CharacterSummary[]; count: number }> {
    return api.get('/characters');
  },

  /**
   * Get detailed character information
   */
  async get(characterId: string): Promise<{ character: CharacterDetail }> {
    return api.get(`/characters/${characterId}`);
  },

  /**
   * Update character information
   */
  async update(
    characterId: string,
    data: UpdateCharacterRequest
  ): Promise<{ character: CharacterDetail }> {
    return api.patch(`/characters/${characterId}`, data);
  },

  /**
   * Select a character for the current session
   * Returns a new JWT with character claim
   */
  async select(characterId: string): Promise<SelectCharacterResponse> {
    return api.post(`/characters/${characterId}/select`);
  },

  /**
   * Get full character stats (attributes, skills, equipped, conditions)
   */
  async getStats(characterId: string): Promise<CharacterStats> {
    const raw = await api.get<RawStats>(`/characters/${characterId}/stats`);
    return {
      attributes: Object.fromEntries(raw.attributes.map((a) => [a.code, a.effective_value])),
      skills: Object.fromEntries(raw.skills.map((s) => [s.code, s.current_level])),
      equipped: raw.equipped.map((e) => ({
        slot: e.equipped_slot,
        itemId: e.item_id,
        itemName: e.name,
        itemType: e.item_type,
        rarity: e.rarity,
      })),
      conditions: raw.conditions.map((c) => ({
        id: c.id,
        conditionId: c.condition_id,
        name: c.name,
        effectDescription: c.effect_description ?? '',
        stackCount: c.current_stacks,
        isActive: true,
      })),
    };
  },

  /**
   * Get character inventory and finances
   */
  async getInventory(characterId: string): Promise<InventoryResponse> {
    const raw = await api.get<RawInventory>(`/characters/${characterId}/inventory`);
    return {
      inventory: raw.items.map((i) => ({
        id: i.id,
        itemId: i.item_id,
        name: i.item_name,
        description: i.item_description ?? undefined,
        itemType: i.item_type,
        rarity: i.rarity,
        quantity: i.quantity,
        maxStack: i.max_stack_size,
        weight: i.weight_kg,
        baseValue: i.base_price,
        condition: i.has_durability ? i.current_durability ?? i.max_durability : undefined,
        maxCondition: i.has_durability ? i.max_durability : undefined,
        isEquipped: i.equipped_slot !== null,
        equippedSlot: i.equipped_slot ?? undefined,
      })),
      capacity: {
        used: raw.items.reduce((sum, i) => sum + i.weight_kg * i.quantity, 0),
        max: DEFAULT_CARRY_CAPACITY,
      },
      finances: raw.finances
        ? {
            credits: raw.finances.primary_currency_balance,
            creditsLifetime: raw.finances.total_earned_career,
            escrowHeld: 0,
          }
        : undefined,
    };
  },

  /**
   * Get character faction standings
   */
  async getFactions(characterId: string): Promise<{ factions: FactionStanding[] }> {
    const raw = await api.get<{ standings: RawStanding[] }>(`/characters/${characterId}/factions`);
    return {
      factions: raw.standings.map((s) => ({
        factionId: s.faction_id,
        name: s.faction_name,
        factionType: s.faction_type,
        reputation: s.current_value,
        tier: s.current_tier ?? 'NEUTRAL',
        isMember: s.is_member === 1,
      })),
    };
  },
};

export default characterService;
