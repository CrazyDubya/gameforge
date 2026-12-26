/**
 * Surge Protocol - Database Module
 */

// Types
export * from './types';

// Query utilities
export {
  // Helpers
  batch,
  generateId,

  // Character
  getCharacter,
  getCharacterByPlayer,
  getCharacterByHandle,
  createCharacter,
  STARTING_CREDITS,
  updateCharacterLocation,
  updateCharacterHealth,
  updateCharacterHumanity,
  updateCharacterRating,
  addCharacterXP,

  // Attributes
  getCharacterAttributes,
  getEffectiveAttribute,

  // Missions
  getMission,
  getAvailableMissions,
  getActiveMission,
  createMissionInstance,
  updateMissionStatus,

  // Factions
  getAllFactions,
  getFactionReputation,
  updateFactionReputation,
  reputationStatement,

  // Inventory
  getCharacterInventory,
  addToInventory,
  removeFromInventory,

  // Rating
  getRatingComponents,
  updateRatingComponents,

  // Leaderboards
  getTopCarriers,

  // Combat
  getCharacterCombatData,
  getNPCCombatData,
  generateProceduralEnemy,
  type CharacterCombatData,
  type NPCCombatData,
  type GeneratedEnemy,

  // Skill Checks
  getSkillCheckData,
  type SkillCheckData,
} from './queries';
