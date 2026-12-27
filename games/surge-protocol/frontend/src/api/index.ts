/**
 * API - Centralized API layer for Surge Protocol
 *
 * Services:
 * - authService: Authentication (login, register, refresh)
 * - characterService: Character management
 * - missionService: Mission operations
 * - economyService: Shops, haggling and the ledger
 * - progressionService: Tiers, training and tracks
 * - factionService: Faction interactions and wars
 */

// =============================================================================
// CLIENT
// =============================================================================

export {
  api,
  ApiError,
  AuthError,
  NetworkError,
  type ApiResponse,
} from './client';

// =============================================================================
// AUTH SERVICE
// =============================================================================

export { authService } from './authService';

// =============================================================================
// CHARACTER SERVICE
// =============================================================================

export {
  characterService,
  // Types
  type CreateCharacterRequest,
  type CreationOptions,
  type UpdateCharacterRequest,
  type CharacterSummary,
  type CharacterDetail,
  type CharacterStats,
  type EquippedItem,
  type CharacterCondition,
  type InventoryResponse,
  type InventoryItem,
  type FactionStanding,
  type SelectCharacterResponse,
} from './characterService';

// =============================================================================
// MISSION SERVICE
// =============================================================================

export {
  missionService,
  // Types
  type MissionActionType,
  type MissionActionRequest,
  type MissionActionResult,
  type MissionActionResponse,
  type MissionRewards,
  type CompleteMissionRequest,
  type CompleteMissionResponse,
  type AbandonMissionResponse,
} from './missionService';

// =============================================================================
// ECONOMY SERVICE
// =============================================================================

export {
  economyService,
  // Types
  type Market,
  type Shop,
  type ShopItem,
  type StockItem,
  type OwnedItem,
  type TradeResult,
  type HaggleResult,
  type Ledger,
  type LedgerEntry,
} from './economyService';

// =============================================================================
// COMBAT SERVICE
// =============================================================================

export {
  combatService,
  // Types
  type Fight,
  type FightAction,
  type FightOverview,
  type Fighter,
  type StreetFight,
} from './combatService';

// =============================================================================
// PROGRESSION SERVICE
// =============================================================================

export { progressionService, type Progression } from './progressionService';

// =============================================================================
// FACTION SERVICE
// =============================================================================

export {
  factionService,
  // Types
  type ReputationTier,
  type FactionSummary,
  type FactionLink,
  type FactionJob,
  type FactionDetail,
  type FactionPerk,
  type StandingResponse,
  type FactionMember,
  type War,
  type WarSide,
  type WarObjective,
  type TheaterWar,
  type OperationType,
  type WarOperation,
  type WarEvent,
  type Theater,
  type OperationResult,
} from './factionService';
