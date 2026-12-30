-- SURGE PROTOCOL: the whole database
--
-- One file, because nothing had launched when it was written. Once players have
-- data, do not edit it: add 0002_name.sql with the change instead.

-- ############################################################
-- SETUP AND ENUMS
-- ############################################################

-- Enable foreign keys
PRAGMA foreign_keys = ON;

-- ============================================
-- ENUM REFERENCE TABLES
-- SQLite doesn't support ENUMs natively, so we use reference tables
-- ============================================

-- Character Enums
CREATE TABLE IF NOT EXISTS enum_sex_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_sex_type (value) VALUES
    ('MALE'), ('FEMALE'), ('INTERSEX'), ('NONE'),
    ('NONBINARY'), ('SYNTHETIC'), ('UNKNOWN');

CREATE TABLE IF NOT EXISTS enum_blood_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_blood_type (value) VALUES
    ('O_POS'), ('O_NEG'), ('A_POS'), ('A_NEG'), ('B_POS'), ('B_NEG'),
    ('AB_POS'), ('AB_NEG'), ('SYNTHETIC'), ('UNKNOWN');

CREATE TABLE IF NOT EXISTS enum_consciousness_state (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_consciousness_state (value) VALUES
    ('NORMAL'), ('FRAGMENTED'), ('NETWORKED'), ('ASCENDED'), ('ROGUE'), ('DORMANT'), ('DEAD');

CREATE TABLE IF NOT EXISTS enum_corporate_standing (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_corporate_standing (value) VALUES
    ('EXEMPLARY'), ('GOOD'), ('NEUTRAL'), ('PROBATION'), ('SUSPENDED'), ('TERMINATED'), ('ROGUE');

CREATE TABLE IF NOT EXISTS enum_origin_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_origin_type (value) VALUES
    ('STREET_KID'), ('CORPO_DROPOUT'), ('IMMIGRANT'), ('MILITARY_VET'), ('ACADEMIC'),
    ('CRIMINAL'), ('INHERITED_DEBT'), ('REFUGEE'), ('IDEALIST');

CREATE TABLE IF NOT EXISTS enum_convergence_path (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_convergence_path (value) VALUES
    ('ASCENSION'), ('ROGUE'), ('UNDECIDED'), ('REFUSED');

-- Attribute & Skill Enums
CREATE TABLE IF NOT EXISTS enum_attribute_category (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_attribute_category (value) VALUES
    ('PHYSICAL'), ('MENTAL'), ('SOCIAL'), ('TECHNICAL'), ('METAPHYSICAL'), ('DERIVED');

CREATE TABLE IF NOT EXISTS enum_skill_category (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_skill_category (value) VALUES
    ('COMBAT'), ('MOVEMENT'), ('TECHNICAL'), ('SOCIAL'), ('KNOWLEDGE'),
    ('SURVIVAL'), ('VEHICLE'), ('HACKING'), ('MEDICAL'), ('CRAFT'), ('PERFORMANCE');

-- Item & Equipment Enums
CREATE TABLE IF NOT EXISTS enum_rarity (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_rarity (value) VALUES
    ('COMMON'), ('UNCOMMON'), ('RARE'), ('EPIC'), ('LEGENDARY'), ('UNIQUE'), ('PROTOTYPE'), ('CORRUPTED');

CREATE TABLE IF NOT EXISTS enum_item_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_item_type (value) VALUES
    ('WEAPON'), ('ARMOR'), ('CLOTHING'), ('TOOL'), ('CONSUMABLE'), ('COMPONENT'),
    ('DATA'), ('KEY_ITEM'), ('JUNK'), ('CONTAINER'), ('CURRENCY'), ('VEHICLE_PART'),
    ('SOFTWARE'), ('CONTRABAND');

CREATE TABLE IF NOT EXISTS enum_equipment_slot (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_equipment_slot (value) VALUES
    ('HEAD'), ('FACE'), ('EYES'), ('EARS'), ('NECK'), ('TORSO'), ('BACK'),
    ('ARMS'), ('HANDS'), ('WAIST'), ('LEGS'), ('FEET'), ('WEAPON_PRIMARY'),
    ('WEAPON_SECONDARY'), ('WEAPON_MELEE'), ('TOOL_1'), ('TOOL_2');

CREATE TABLE IF NOT EXISTS enum_weapon_class (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_weapon_class (value) VALUES
    ('PISTOL'), ('SMG'), ('ASSAULT_RIFLE'), ('SHOTGUN'), ('SNIPER'), ('LMG'),
    ('MELEE_BLADE'), ('MELEE_BLUNT'), ('THROWN'), ('BOW'), ('LAUNCHER'), ('ENERGY'), ('EXOTIC');

CREATE TABLE IF NOT EXISTS enum_damage_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_damage_type (value) VALUES
    ('KINETIC'), ('ENERGY'), ('THERMAL'), ('ELECTRICAL'), ('CHEMICAL'),
    ('EMP'), ('SONIC'), ('RADIATION'), ('NEURAL'), ('BLEED'), ('TRUE');

-- Mission Enums
CREATE TABLE IF NOT EXISTS enum_mission_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_mission_type (value) VALUES
    ('DELIVERY_STANDARD'), ('DELIVERY_EXPRESS'), ('DELIVERY_FRAGILE'), ('DELIVERY_HAZMAT'),
    ('DELIVERY_COVERT'), ('DELIVERY_CONTESTED'), ('ESCORT_PERSON'), ('ESCORT_VEHICLE'),
    ('EXTRACTION'), ('INSERTION'), ('DATA_TRANSFER'), ('DEAD_DROP'), ('INTERCEPTION'),
    ('SURVEILLANCE'), ('STORY_MISSION');

CREATE TABLE IF NOT EXISTS enum_mission_status (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_mission_status (value) VALUES
    ('AVAILABLE'), ('ACCEPTED'), ('IN_PROGRESS'), ('CARGO_ACQUIRED'), ('EN_ROUTE'),
    ('AT_DESTINATION'), ('COMPLETED_SUCCESS'), ('COMPLETED_PARTIAL'), ('FAILED'),
    ('ABANDONED'), ('EXPIRED'), ('COMPLETED');

CREATE TABLE IF NOT EXISTS enum_cargo_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_cargo_type (value) VALUES
    ('PACKAGE_SMALL'), ('PACKAGE_MEDIUM'), ('PACKAGE_LARGE'), ('DOCUMENT'),
    ('DATA_PHYSICAL'), ('DATA_DIGITAL'), ('FOOD_HOT'), ('FOOD_COLD'),
    ('MEDICAL_SUPPLIES'), ('MEDICAL_URGENT'), ('BIOLOGICALS'), ('ORGAN_TRANSPORT'),
    ('WEAPONS'), ('CONTRABAND'), ('PERSON_VIP'), ('PERSON_COVERT'), ('UNKNOWN_SEALED');

-- World Enums
CREATE TABLE IF NOT EXISTS enum_region_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_region_type (value) VALUES
    ('METROPOLITAN'), ('URBAN'), ('SUBURBAN'), ('INDUSTRIAL'), ('COMMERCIAL'),
    ('RESIDENTIAL'), ('SLUM'), ('CORPORATE_ZONE'), ('GOVERNMENT'), ('MILITARY'),
    ('UNDERGROUND'), ('OFFSHORE');

CREATE TABLE IF NOT EXISTS enum_location_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_location_type (value) VALUES
    ('DISTRICT'), ('STREET'), ('BUILDING_RESIDENTIAL'), ('BUILDING_COMMERCIAL'),
    ('BUILDING_CORPORATE'), ('WAREHOUSE'), ('RESTAURANT'), ('BAR'), ('CLUB'),
    ('SHOP_GENERAL'), ('SHOP_WEAPONS'), ('SHOP_AUGMENTS'), ('CLINIC'), ('SAFE_HOUSE'),
    ('GARAGE'), ('TRANSIT_STATION'), ('ROOFTOP'), ('TUNNEL'), ('BLACK_MARKET'),
    ('INTERSTITIAL_NODE');

CREATE TABLE IF NOT EXISTS enum_access_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_access_type (value) VALUES
    ('PUBLIC'), ('SEMI_PUBLIC'), ('PRIVATE_RESIDENTIAL'), ('PRIVATE_COMMERCIAL'),
    ('CORPORATE_RESTRICTED'), ('GOVERNMENT_RESTRICTED'), ('FACTION_ONLY'),
    ('VIP_ONLY'), ('CRIMINAL_CONTROLLED'), ('INTERSTITIAL');

-- NPC & Faction Enums
CREATE TABLE IF NOT EXISTS enum_npc_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_npc_type (value) VALUES
    ('UNIQUE_STORY'), ('UNIQUE_SIDE'), ('RECURRING'), ('GENERIC_NAMED'),
    ('GENERIC_UNNAMED'), ('PROCEDURAL'), ('FACTION_LEADER'), ('VENDOR'),
    ('TRAINER'), ('QUEST_GIVER'), ('CONTACT'), ('ENEMY'), ('CIVILIAN');

CREATE TABLE IF NOT EXISTS enum_faction_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_faction_type (value) VALUES
    ('MEGACORP'), ('CORPORATION'), ('GOVERNMENT'), ('LAW_ENFORCEMENT'), ('MILITARY'),
    ('GANG'), ('SYNDICATE'), ('CULT'), ('MOVEMENT'), ('COLLECTIVE'), ('GUILD'), ('MERCENARY_GROUP');

CREATE TABLE IF NOT EXISTS enum_reputation_tier (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_reputation_tier (value) VALUES
    ('EXALTED'), ('REVERED'), ('HONORED'), ('FRIENDLY'), ('NEUTRAL'),
    ('UNFRIENDLY'), ('HOSTILE'), ('HATED'), ('NEMESIS'), ('ALLIED');

-- Combat Enums
CREATE TABLE IF NOT EXISTS enum_condition_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_condition_type (value) VALUES
    ('BUFF'), ('DEBUFF'), ('DOT'), ('HOT'), ('CROWD_CONTROL'), ('MOVEMENT_IMPAIR'),
    ('MENTAL'), ('PHYSICAL'), ('ENVIRONMENTAL'), ('MEDICAL'), ('ADDICTION'),
    ('CYBERPSYCHOSIS'), ('HACKING');

CREATE TABLE IF NOT EXISTS enum_combat_status (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_combat_status (value) VALUES
    ('INITIALIZING'), ('PLAYER_TURN'), ('ENEMY_TURN'), ('PROCESSING'),
    ('PAUSED'), ('VICTORY'), ('DEFEAT'), ('RETREAT'), ('INTERRUPTED');

-- Quest & Narrative Enums
CREATE TABLE IF NOT EXISTS enum_quest_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_quest_type (value) VALUES
    ('MAIN_STORY'), ('MAJOR_SIDE'), ('MINOR_SIDE'), ('FACTION'), ('DAILY'),
    ('WEEKLY'), ('BOUNTY'), ('EXPLORATION'), ('COLLECTION'), ('TUTORIAL'), ('SECRET');

CREATE TABLE IF NOT EXISTS enum_quest_status (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_quest_status (value) VALUES
    ('AVAILABLE'), ('ACCEPTED'), ('IN_PROGRESS'), ('READY_TO_TURN_IN'),
    ('COMPLETED'), ('FAILED'), ('ABANDONED'), ('EXPIRED');

CREATE TABLE IF NOT EXISTS enum_dialogue_tone (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_dialogue_tone (value) VALUES
    ('NEUTRAL'), ('FRIENDLY'), ('PROFESSIONAL'), ('AGGRESSIVE'), ('THREATENING'),
    ('SYMPATHETIC'), ('SARCASTIC'), ('FLIRTATIOUS'), ('CONFIDENT'), ('HUMOROUS');

-- Economy Enums
CREATE TABLE IF NOT EXISTS enum_currency_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_currency_type (value) VALUES
    ('STANDARD'), ('CORPORATE'), ('FACTION'), ('CRYPTO'), ('PHYSICAL'), ('REWARD'), ('SPECIAL');

CREATE TABLE IF NOT EXISTS enum_transaction_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_transaction_type (value) VALUES
    ('DELIVERY_PAYMENT'), ('MISSION_REWARD'), ('PURCHASE'), ('SALE'), ('REPAIR'),
    ('MEDICAL'), ('INSURANCE_PREMIUM'), ('TAX_PAYMENT'), ('FINE'), ('BRIBE'),
    ('DEBT_PAYMENT'), ('THEFT_LOSS'), ('GAMBLING_WIN'), ('BLACK_MARKET');

CREATE TABLE IF NOT EXISTS enum_contract_status (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_contract_status (value) VALUES
    ('OFFERED'), ('UNDER_REVIEW'), ('ACTIVE'), ('PROBATION'), ('SUSPENDED'),
    ('BREACHED'), ('TERMINATED'), ('COMPLETED'), ('EXPIRED');

CREATE TABLE IF NOT EXISTS enum_debt_status (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_debt_status (value) VALUES
    ('CURRENT'), ('LATE'), ('DELINQUENT'), ('DEFAULT'), ('IN_COLLECTION'),
    ('RESTRUCTURED'), ('FORGIVEN'), ('PAID_OFF');

-- Meta/System Enums
CREATE TABLE IF NOT EXISTS enum_difficulty_level (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_difficulty_level (value) VALUES
    ('STORY'), ('EASY'), ('NORMAL'), ('HARD'), ('NIGHTMARE'), ('IRONMAN'), ('CUSTOM');

CREATE TABLE IF NOT EXISTS enum_save_type (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_save_type (value) VALUES
    ('MANUAL'), ('AUTO'), ('QUICK'), ('CHECKPOINT'), ('IRONMAN'), ('BACKUP'), ('CLOUD');

CREATE TABLE IF NOT EXISTS enum_privacy_level (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_privacy_level (value) VALUES
    ('PUBLIC'), ('FRIENDS_ONLY'), ('PRIVATE'), ('INVISIBLE');

-- Augmentation Enums
CREATE TABLE IF NOT EXISTS enum_augment_category (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_augment_category (value) VALUES
    ('NEURAL'), ('SENSORY'), ('SKELETAL'), ('MUSCULAR'), ('DERMAL'), ('ORGAN'),
    ('LIMB'), ('CIRCULATORY'), ('ENDOCRINE'), ('INTERFACE'), ('COSMETIC'), ('EXPERIMENTAL');

-- Vehicle Enums
CREATE TABLE IF NOT EXISTS enum_vehicle_class (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_vehicle_class (value) VALUES
    ('BIKE'), ('CAR'), ('TRUCK'), ('VAN'), ('SUV'), ('MOTORCYCLE'), ('SCOOTER'),
    ('QUADCOPTER'), ('VTOL'), ('BOAT'), ('MECH_LIGHT'), ('MECH_HEAVY'), ('EXOTIC');

CREATE TABLE IF NOT EXISTS enum_drone_state (
    value TEXT PRIMARY KEY
);
INSERT OR IGNORE INTO enum_drone_state (value) VALUES
    ('STORED'), ('DEPLOYED'), ('HOVERING'), ('MOVING'), ('ATTACKING'), ('DEFENDING'),
    ('RETURNING'), ('CHARGING'), ('DAMAGED'), ('DESTROYED'), ('LOST'), ('HIJACKED');

-- ############################################################
-- CORE CHARACTER
-- ############################################################

-- ============================================
-- ATTRIBUTE DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS attribute_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    abbreviation TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL REFERENCES enum_attribute_category(value),

    -- Scaling
    base_value INTEGER DEFAULT 5,
    min_value INTEGER DEFAULT 1,
    max_value INTEGER DEFAULT 10,
    max_augmented_value INTEGER DEFAULT 15,

    -- Costs
    xp_cost_per_point TEXT, -- JSON array
    training_available INTEGER DEFAULT 1, -- BOOLEAN

    -- Effects
    derived_stats TEXT, -- JSON
    resource_pool_contribution TEXT, -- JSON

    -- Meta
    display_order INTEGER,
    icon_asset TEXT,
    color_hex TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- TRACKS (Career Paths)
-- ============================================

CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    tagline TEXT,
    description TEXT,
    philosophy TEXT,

    -- Requirements
    unlock_tier INTEGER DEFAULT 3,
    prerequisite_missions TEXT, -- JSON

    -- Bonuses
    attribute_bonuses TEXT, -- JSON
    skill_bonuses TEXT, -- JSON
    starting_equipment TEXT, -- JSON

    -- Features
    unique_mechanics TEXT,
    resource_pool_type TEXT,

    -- Display
    icon_asset TEXT,
    color_primary TEXT,
    color_secondary TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- SPECIALIZATIONS
-- ============================================

CREATE TABLE IF NOT EXISTS specializations (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    track_id TEXT REFERENCES tracks(id),

    -- Description
    tagline TEXT,
    description TEXT,
    playstyle TEXT,

    -- Requirements
    unlock_tier INTEGER DEFAULT 6,
    required_skills TEXT, -- JSON
    required_reputation TEXT, -- JSON
    unlock_mission_id TEXT,

    -- Bonuses
    attribute_bonuses TEXT, -- JSON
    skill_bonuses TEXT, -- JSON
    ability_unlocks TEXT, -- JSON

    -- Signature
    signature_ability_id TEXT,
    signature_passive_id TEXT,

    -- Display
    icon_asset TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- TIER DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS tier_definitions (
    id TEXT PRIMARY KEY,
    tier_number INTEGER UNIQUE NOT NULL,
    name TEXT NOT NULL,
    rating_minimum REAL NOT NULL,
    rating_maximum REAL NOT NULL,
    description TEXT,
    narrative_milestone TEXT,

    -- Unlocks
    unlocks_content TEXT, -- JSON
    attribute_points_granted INTEGER DEFAULT 0,
    skill_points_granted INTEGER DEFAULT 0,
    ability_points_granted INTEGER DEFAULT 0,

    -- Requirements
    missions_required INTEGER DEFAULT 0,
    special_requirements TEXT, -- JSON

    -- Rewards
    tier_reward_credits INTEGER DEFAULT 0,
    tier_reward_items TEXT, -- JSON

    -- Meta
    color_hex TEXT,
    badge_asset TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTERS (Main Player Data)
-- ============================================

CREATE TABLE IF NOT EXISTS characters (
    id TEXT PRIMARY KEY,
    player_id TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),

    -- Identity
    legal_name TEXT NOT NULL,
    street_name TEXT,
    handle TEXT UNIQUE,

    -- Physical
    sex TEXT REFERENCES enum_sex_type(value),
    age INTEGER,
    height_cm INTEGER,
    weight_kg REAL,
    blood_type TEXT REFERENCES enum_blood_type(value),

    -- Visual
    appearance_data TEXT, -- JSON for character creation
    portrait_asset TEXT,

    -- Corporate Status
    omnideliver_id TEXT UNIQUE,
    corporate_standing TEXT DEFAULT 'NEUTRAL' REFERENCES enum_corporate_standing(value),
    employee_since TEXT,

    -- Progression
    current_tier INTEGER DEFAULT 1,
    current_xp INTEGER DEFAULT 0,
    xp_to_next_tier INTEGER,
    lifetime_xp INTEGER DEFAULT 0,

    -- Track/Spec
    track_id TEXT REFERENCES tracks(id),
    specialization_id TEXT REFERENCES specializations(id),
    convergence_path TEXT DEFAULT 'UNDECIDED' REFERENCES enum_convergence_path(value),

    -- Rating
    carrier_rating REAL DEFAULT 3.0,
    rating_visible REAL DEFAULT 3.0,
    rating_hidden_modifier REAL DEFAULT 0.0,
    total_deliveries INTEGER DEFAULT 0,
    perfect_deliveries INTEGER DEFAULT 0,
    failed_deliveries INTEGER DEFAULT 0,

    -- Resources
    current_health INTEGER DEFAULT 100,
    max_health INTEGER DEFAULT 100,
    current_stamina INTEGER DEFAULT 100,
    max_stamina INTEGER DEFAULT 100,
    current_humanity INTEGER DEFAULT 100,
    max_humanity INTEGER DEFAULT 100,

    -- Consciousness
    consciousness_state TEXT DEFAULT 'NORMAL' REFERENCES enum_consciousness_state(value),
    network_integration_level INTEGER DEFAULT 0,
    fork_count INTEGER DEFAULT 0,

    -- Location
    current_location_id TEXT,
    home_location_id TEXT,

    -- Status
    is_active INTEGER DEFAULT 1, -- BOOLEAN
    is_dead INTEGER DEFAULT 0, -- BOOLEAN
    death_timestamp TEXT,
    death_cause TEXT,

    -- Meta
    total_playtime_seconds INTEGER DEFAULT 0,
    last_played TEXT,

    active_vehicle_id TEXT REFERENCES character_vehicles(id)
);

-- ============================================
-- CHARACTER ATTRIBUTES (Per-Character Stats)
-- ============================================

CREATE TABLE IF NOT EXISTS character_attributes (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    attribute_id TEXT NOT NULL REFERENCES attribute_definitions(id),

    -- Values
    base_value INTEGER DEFAULT 5,
    current_value INTEGER DEFAULT 5,
    bonus_from_augments INTEGER DEFAULT 0,
    bonus_from_items INTEGER DEFAULT 0,
    bonus_from_conditions INTEGER DEFAULT 0,
    temporary_modifier INTEGER DEFAULT 0,

    -- Tracking
    times_increased INTEGER DEFAULT 0,
    xp_invested INTEGER DEFAULT 0,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),

    UNIQUE(character_id, attribute_id)
);

-- ============================================
-- RATING COMPONENTS
-- ============================================

CREATE TABLE IF NOT EXISTS rating_components (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,

    -- Speed
    avg_delivery_time_vs_estimate REAL DEFAULT 1.0,
    express_deliveries_completed INTEGER DEFAULT 0,
    late_deliveries INTEGER DEFAULT 0,

    -- Care
    packages_damaged INTEGER DEFAULT 0,
    packages_lost INTEGER DEFAULT 0,
    fragile_success_rate REAL DEFAULT 1.0,

    -- Reliability
    missions_accepted INTEGER DEFAULT 0,
    missions_completed INTEGER DEFAULT 0,
    missions_abandoned INTEGER DEFAULT 0,
    consecutive_completions INTEGER DEFAULT 0,

    -- Customer
    five_star_ratings INTEGER DEFAULT 0,
    one_star_ratings INTEGER DEFAULT 0,
    complaints_received INTEGER DEFAULT 0,
    compliments_received INTEGER DEFAULT 0,

    -- Hidden (Algorithm tracking)
    corporate_compliance_score REAL DEFAULT 1.0,
    route_obedience REAL DEFAULT 1.0,
    surveillance_cooperation REAL DEFAULT 1.0,
    unauthorized_stops INTEGER DEFAULT 0,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER BACKSTORY
-- ============================================

CREATE TABLE IF NOT EXISTS character_backstory (
    id TEXT PRIMARY KEY,
    character_id TEXT UNIQUE NOT NULL REFERENCES characters(id) ON DELETE CASCADE,

    -- Origin
    origin_type TEXT REFERENCES enum_origin_type(value),
    origin_location_id TEXT,
    origin_narrative TEXT,

    -- Family
    family_status TEXT,
    family_description TEXT,
    family_debt_amount INTEGER DEFAULT 0,

    -- Education
    education_level TEXT,
    education_institution TEXT,
    education_specialty TEXT,

    -- Pre-Courier
    previous_occupation TEXT,
    previous_employer TEXT,
    years_as_courier INTEGER DEFAULT 0,

    -- Motivation
    primary_motivation TEXT,
    secondary_motivation TEXT,
    long_term_goal TEXT,

    -- Secrets
    hidden_past TEXT,
    dark_secret TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER MEMORIES
-- ============================================

CREATE TABLE IF NOT EXISTS character_memories (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,

    -- Memory
    memory_type TEXT,
    title TEXT,
    description TEXT,
    emotional_weight INTEGER, -- -100 to 100

    -- Source
    is_real INTEGER DEFAULT 1, -- BOOLEAN
    is_implanted INTEGER DEFAULT 0, -- BOOLEAN
    source_npc_id TEXT,
    source_mission_id TEXT,

    -- State
    is_locked INTEGER DEFAULT 0, -- BOOLEAN
    is_corrupted INTEGER DEFAULT 0, -- BOOLEAN
    is_sold INTEGER DEFAULT 0, -- BOOLEAN

    -- Value
    memory_value_creds INTEGER DEFAULT 0,

    -- Triggers
    trigger_conditions TEXT, -- JSON
    narrative_unlocks TEXT, -- JSON

    occurred_at TEXT,
    created_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_characters_player ON characters(player_id);
CREATE INDEX IF NOT EXISTS idx_characters_handle ON characters(handle);
CREATE INDEX IF NOT EXISTS idx_characters_rating ON characters(carrier_rating);
CREATE INDEX IF NOT EXISTS idx_characters_tier ON characters(current_tier);
CREATE INDEX IF NOT EXISTS idx_character_attributes_char ON character_attributes(character_id);
CREATE INDEX IF NOT EXISTS idx_specializations_track ON specializations(track_id);
CREATE INDEX IF NOT EXISTS idx_character_memories_char ON character_memories(character_id);

-- ############################################################
-- AUGMENTATION
-- ############################################################

-- ============================================
-- BODY LOCATIONS
-- ============================================

CREATE TABLE IF NOT EXISTS body_locations (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    parent_location_id TEXT REFERENCES body_locations(id),

    -- Slots
    augment_slots INTEGER DEFAULT 1,
    critical_organ INTEGER DEFAULT 0, -- BOOLEAN
    visible_externally INTEGER DEFAULT 1, -- BOOLEAN
    symmetrical INTEGER DEFAULT 0, -- BOOLEAN

    -- Gameplay
    damage_multiplier REAL DEFAULT 1.0,
    natural_armor INTEGER DEFAULT 0,
    nerve_density INTEGER DEFAULT 50,

    -- Requirements
    min_tier_to_augment INTEGER DEFAULT 1,
    requires_surgery INTEGER DEFAULT 1, -- BOOLEAN
    surgery_risk_base INTEGER DEFAULT 10,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- AUGMENT MANUFACTURERS
-- ============================================

CREATE TABLE IF NOT EXISTS augment_manufacturers (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    tagline TEXT,
    description TEXT,
    headquarters_location_id TEXT,

    -- Reputation
    quality_rating INTEGER DEFAULT 50,
    reliability_rating INTEGER DEFAULT 50,
    innovation_rating INTEGER DEFAULT 50,
    ethics_rating INTEGER DEFAULT 50,
    price_tier INTEGER DEFAULT 3,

    -- Specialization
    primary_category TEXT REFERENCES enum_augment_category(value),
    secondary_categories TEXT, -- JSON
    signature_tech TEXT,

    -- Business
    is_corporate_approved INTEGER DEFAULT 1, -- BOOLEAN
    black_market_presence INTEGER DEFAULT 0,
    faction_alignment_id TEXT,

    -- Bonuses
    brand_bonus_effect TEXT, -- JSON
    warranty_terms TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- AUGMENT DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS augment_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    manufacturer TEXT,
    model TEXT,
    description TEXT,
    lore_description TEXT,
    flavor_text TEXT,

    -- Classification
    category TEXT REFERENCES enum_augment_category(value),
    subcategory TEXT,
    rarity TEXT DEFAULT 'COMMON' REFERENCES enum_rarity(value),
    quality_tier INTEGER DEFAULT 1,
    is_prototype INTEGER DEFAULT 0, -- BOOLEAN
    is_black_market INTEGER DEFAULT 0, -- BOOLEAN
    is_corrupted INTEGER DEFAULT 0, -- BOOLEAN

    -- Requirements
    required_tier INTEGER DEFAULT 1,
    required_track_id TEXT REFERENCES tracks(id),
    required_specialization_id TEXT REFERENCES specializations(id),
    required_augments TEXT, -- JSON
    incompatible_augments TEXT, -- JSON
    required_attributes TEXT, -- JSON

    -- Installation
    body_location_id TEXT REFERENCES body_locations(id),
    slots_consumed INTEGER DEFAULT 1,
    surgery_required INTEGER DEFAULT 1, -- BOOLEAN
    surgery_difficulty INTEGER DEFAULT 5,
    installation_time_hours REAL DEFAULT 2.0,
    recovery_time_days INTEGER DEFAULT 1,
    rejection_chance_base REAL DEFAULT 0.01,

    -- Costs
    base_price_creds INTEGER DEFAULT 1000,
    installation_cost_creds INTEGER DEFAULT 500,
    maintenance_cost_monthly INTEGER DEFAULT 100,
    power_consumption INTEGER DEFAULT 10,
    humanity_cost INTEGER DEFAULT 5,

    -- Effects
    attribute_modifiers TEXT, -- JSON
    stat_modifiers TEXT, -- JSON
    grants_abilities TEXT, -- JSON
    grants_passives TEXT, -- JSON
    special_effects TEXT, -- JSON

    -- Drawbacks
    side_effects TEXT, -- JSON
    maintenance_requirements TEXT, -- JSON
    malfunction_chance REAL DEFAULT 0.001,
    detection_signature INTEGER DEFAULT 20,

    -- Upgrade Path
    upgrade_from_id TEXT REFERENCES augment_definitions(id),
    upgrade_to TEXT, -- JSON
    upgrade_cost_multiplier REAL DEFAULT 1.5,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER AUGMENTS (Installed)
-- ============================================

CREATE TABLE IF NOT EXISTS character_augments (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    augment_definition_id TEXT NOT NULL REFERENCES augment_definitions(id),
    installed_at TEXT DEFAULT (datetime('now')),

    -- Installation
    body_location_id TEXT REFERENCES body_locations(id),
    installed_by_npc_id TEXT,
    installation_quality INTEGER DEFAULT 80,
    is_corporate_installed INTEGER DEFAULT 0, -- BOOLEAN
    has_corporate_backdoor INTEGER DEFAULT 0, -- BOOLEAN

    -- State
    is_active INTEGER DEFAULT 1, -- BOOLEAN
    is_damaged INTEGER DEFAULT 0, -- BOOLEAN
    damage_level INTEGER DEFAULT 0,
    is_malfunctioning INTEGER DEFAULT 0, -- BOOLEAN
    malfunction_type TEXT,
    charge_level INTEGER DEFAULT 100,

    -- Integration
    integration_level INTEGER DEFAULT 50,
    rejection_risk_current REAL DEFAULT 0.01,
    last_maintenance TEXT,
    maintenance_overdue INTEGER DEFAULT 0, -- BOOLEAN

    -- Customization
    custom_name TEXT,
    cosmetic_modifications TEXT, -- JSON
    software_version TEXT,
    firmware_modified INTEGER DEFAULT 0, -- BOOLEAN

    -- Tracking
    times_activated INTEGER DEFAULT 0,
    total_active_hours REAL DEFAULT 0,
    critical_activations INTEGER DEFAULT 0,
    malfunction_count INTEGER DEFAULT 0,

    -- Corporate
    corporate_tracked INTEGER DEFAULT 0, -- BOOLEAN
    warranty_expires TEXT,
    debt_attached_id TEXT,
    can_be_repossessed INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- AUGMENT SETS (Synergy Bonuses)
-- ============================================

CREATE TABLE IF NOT EXISTS augment_sets (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    manufacturer TEXT,

    -- Composition
    required_augments TEXT, -- JSON
    optional_augments TEXT, -- JSON
    min_augments_for_bonus INTEGER DEFAULT 2,

    -- Bonuses
    partial_bonus_effects TEXT, -- JSON
    full_set_bonus_effects TEXT, -- JSON
    grants_ability_id TEXT,
    grants_passive_id TEXT,

    -- Requirements
    required_tier INTEGER DEFAULT 1,
    required_track_id TEXT REFERENCES tracks(id),
    required_specialization_id TEXT REFERENCES specializations(id),

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- HUMANITY THRESHOLDS
-- ============================================

CREATE TABLE IF NOT EXISTS humanity_thresholds (
    id TEXT PRIMARY KEY,
    threshold_value INTEGER UNIQUE NOT NULL,
    threshold_name TEXT NOT NULL,
    description TEXT,

    -- Effects
    condition_id TEXT,
    behavioral_changes TEXT,
    dialogue_changes TEXT, -- JSON
    ability_unlocks TEXT, -- JSON
    ability_locks TEXT, -- JSON

    -- Recovery
    can_recover INTEGER DEFAULT 1, -- BOOLEAN
    recovery_methods TEXT, -- JSON
    permanent_effects TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- HUMANITY EVENTS
-- ============================================

CREATE TABLE IF NOT EXISTS humanity_events (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    occurred_at TEXT DEFAULT (datetime('now')),

    -- Change
    humanity_before INTEGER,
    humanity_after INTEGER,
    change_amount INTEGER,
    change_source TEXT,
    source_id TEXT,

    -- Threshold
    crossed_threshold INTEGER,
    triggered_condition_id TEXT,
    episode_severity INTEGER,

    -- Recovery
    therapy_applied INTEGER DEFAULT 0, -- BOOLEAN
    anchor_used INTEGER DEFAULT 0, -- BOOLEAN
    narrative_event_id TEXT
);

-- ============================================
-- BLACK MARKET PAYMENT TYPES
-- ============================================

CREATE TABLE IF NOT EXISTS black_market_payment_types (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Mechanics
    is_currency INTEGER DEFAULT 0, -- BOOLEAN
    is_service INTEGER DEFAULT 0, -- BOOLEAN
    is_permanent_loss INTEGER DEFAULT 0, -- BOOLEAN
    humanity_impact INTEGER DEFAULT 0,

    -- Conversion
    cred_equivalent_base INTEGER DEFAULT 0,
    conversion_variable INTEGER DEFAULT 0, -- BOOLEAN
    market_demand_modifier REAL DEFAULT 1.0,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_augment_defs_category ON augment_definitions(category);
CREATE INDEX IF NOT EXISTS idx_augment_defs_rarity ON augment_definitions(rarity);
CREATE INDEX IF NOT EXISTS idx_augment_defs_tier ON augment_definitions(required_tier);
CREATE INDEX IF NOT EXISTS idx_char_augments_char ON character_augments(character_id);
CREATE INDEX IF NOT EXISTS idx_char_augments_def ON character_augments(augment_definition_id);
CREATE INDEX IF NOT EXISTS idx_humanity_events_char ON humanity_events(character_id);
CREATE INDEX IF NOT EXISTS idx_body_locations_parent ON body_locations(parent_location_id);

-- ############################################################
-- SKILLS AND EQUIPMENT
-- ############################################################

-- ============================================
-- SKILL DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS skill_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    governing_attribute_id TEXT REFERENCES attribute_definitions(id),
    category TEXT REFERENCES enum_skill_category(value),

    -- Progression
    max_level INTEGER DEFAULT 10,
    xp_per_level TEXT, -- JSON
    training_available INTEGER DEFAULT 1, -- BOOLEAN
    requires_teacher INTEGER DEFAULT 0, -- BOOLEAN

    -- Requirements
    prerequisite_skills TEXT, -- JSON
    required_tier INTEGER DEFAULT 1,
    required_track_id TEXT REFERENCES tracks(id),

    -- Mechanics
    check_difficulty_base INTEGER DEFAULT 10,
    critical_success_threshold INTEGER DEFAULT 20,
    critical_failure_threshold INTEGER DEFAULT 1,
    can_assist INTEGER DEFAULT 1, -- BOOLEAN
    can_retry INTEGER DEFAULT 1, -- BOOLEAN
    retry_penalty INTEGER DEFAULT 2,

    -- Specializations
    has_specializations INTEGER DEFAULT 0, -- BOOLEAN
    specialization_definitions TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER SKILLS
-- ============================================

CREATE TABLE IF NOT EXISTS character_skills (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    skill_id TEXT NOT NULL REFERENCES skill_definitions(id),

    -- Level
    current_level INTEGER DEFAULT 0,
    current_xp INTEGER DEFAULT 0,
    xp_to_next_level INTEGER,

    -- Modifiers
    bonus_from_augments INTEGER DEFAULT 0,
    bonus_from_items INTEGER DEFAULT 0,
    temporary_bonus INTEGER DEFAULT 0,
    temporary_penalty INTEGER DEFAULT 0,

    -- Tracking
    times_used INTEGER DEFAULT 0,
    successes INTEGER DEFAULT 0,
    failures INTEGER DEFAULT 0,
    critical_successes INTEGER DEFAULT 0,
    critical_failures INTEGER DEFAULT 0,
    last_used TEXT,

    -- Specializations
    specializations_unlocked TEXT, -- JSON
    specialization_levels TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),

    UNIQUE(character_id, skill_id)
);

-- ============================================
-- ABILITY DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS ability_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    detailed_description TEXT,
    flavor_text TEXT,

    -- Classification
    ability_type TEXT,
    category TEXT,
    is_signature INTEGER DEFAULT 0, -- BOOLEAN
    is_ultimate INTEGER DEFAULT 0, -- BOOLEAN

    -- Source
    source_type TEXT,
    source_track_id TEXT REFERENCES tracks(id),
    source_specialization_id TEXT REFERENCES specializations(id),
    source_augment_id TEXT REFERENCES augment_definitions(id),
    source_item_id TEXT,

    -- Requirements
    required_tier INTEGER DEFAULT 1,
    required_level INTEGER DEFAULT 1,
    prerequisite_abilities TEXT, -- JSON
    required_attributes TEXT, -- JSON
    required_skills TEXT, -- JSON

    -- Costs
    resource_cost TEXT, -- JSON
    cooldown_seconds INTEGER DEFAULT 0,
    charges INTEGER,
    charge_recovery TEXT,
    humanity_cost INTEGER DEFAULT 0,

    -- Activation
    activation_type TEXT,
    activation_time TEXT,
    range_desc TEXT,
    area_of_effect TEXT, -- JSON
    duration TEXT,
    concentration_required INTEGER DEFAULT 0, -- BOOLEAN

    -- Effects
    primary_effect TEXT, -- JSON
    secondary_effects TEXT, -- JSON
    scaling TEXT, -- JSON
    synergies TEXT, -- JSON

    -- Upgrades
    has_ranks INTEGER DEFAULT 0, -- BOOLEAN
    max_rank INTEGER DEFAULT 1,
    rank_effects TEXT, -- JSON
    upgrade_cost TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER ABILITIES
-- ============================================

CREATE TABLE IF NOT EXISTS character_abilities (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    ability_id TEXT NOT NULL REFERENCES ability_definitions(id),
    acquired_at TEXT DEFAULT (datetime('now')),

    -- State
    is_unlocked INTEGER DEFAULT 1, -- BOOLEAN
    is_equipped INTEGER DEFAULT 0, -- BOOLEAN
    current_rank INTEGER DEFAULT 1,
    current_charges INTEGER,
    cooldown_remaining REAL DEFAULT 0,
    is_on_cooldown INTEGER DEFAULT 0, -- BOOLEAN

    -- Modifications
    custom_name TEXT,
    modifier_augments TEXT, -- JSON
    modifier_items TEXT, -- JSON
    effectiveness_multiplier REAL DEFAULT 1.0,

    -- Tracking
    times_used INTEGER DEFAULT 0,
    successful_uses INTEGER DEFAULT 0,
    damage_dealt_total INTEGER DEFAULT 0,
    targets_affected_total INTEGER DEFAULT 0,
    last_used TEXT,

    -- XP
    xp_invested INTEGER DEFAULT 0,
    xp_to_next_rank INTEGER,

    UNIQUE(character_id, ability_id)
);

-- ============================================
-- PASSIVE DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS passive_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Source
    source_type TEXT,
    source_id TEXT,

    -- Requirements
    required_tier INTEGER DEFAULT 1,
    prerequisite_passives TEXT, -- JSON
    required_condition TEXT,

    -- Effects
    effect_type TEXT,
    effect_target TEXT,
    effect_value REAL,
    effect_is_percentage INTEGER DEFAULT 0, -- BOOLEAN
    stacks INTEGER DEFAULT 0, -- BOOLEAN
    max_stacks INTEGER DEFAULT 1,

    -- Triggering
    trigger_condition TEXT,
    trigger_chance REAL DEFAULT 1.0,
    internal_cooldown INTEGER DEFAULT 0,

    -- Meta
    is_hidden INTEGER DEFAULT 0, -- BOOLEAN
    conflicts_with TEXT, -- JSON
    synergizes_with TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- ITEM DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS item_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    flavor_text TEXT,
    manufacturer TEXT,

    -- Classification
    item_type TEXT REFERENCES enum_item_type(value),
    item_subtype TEXT,
    rarity TEXT DEFAULT 'COMMON' REFERENCES enum_rarity(value),
    quality_tier INTEGER DEFAULT 1,
    is_unique INTEGER DEFAULT 0, -- BOOLEAN
    is_quest_item INTEGER DEFAULT 0, -- BOOLEAN
    is_illegal INTEGER DEFAULT 0, -- BOOLEAN
    illegality_level INTEGER DEFAULT 0,

    -- Physical
    weight_kg REAL DEFAULT 0.1,
    size_category TEXT,
    dimensions_cm TEXT, -- JSON
    is_foldable INTEGER DEFAULT 0, -- BOOLEAN
    folded_dimensions_cm TEXT, -- JSON

    -- Requirements
    required_tier INTEGER DEFAULT 1,
    required_attributes TEXT, -- JSON
    required_skills TEXT, -- JSON
    required_augments TEXT, -- JSON
    required_license TEXT,

    -- Economy
    base_price INTEGER DEFAULT 100,
    street_price_modifier REAL DEFAULT 1.0,
    black_market_price_modifier REAL DEFAULT 1.5,
    is_fenceable INTEGER DEFAULT 1, -- BOOLEAN
    fence_value_modifier REAL DEFAULT 0.5,

    -- Inventory
    max_stack_size INTEGER DEFAULT 1,
    is_consumable INTEGER DEFAULT 0, -- BOOLEAN
    is_equippable INTEGER DEFAULT 0, -- BOOLEAN
    equipment_slot TEXT REFERENCES enum_equipment_slot(value),
    quick_slot_eligible INTEGER DEFAULT 0, -- BOOLEAN

    -- Durability
    has_durability INTEGER DEFAULT 0, -- BOOLEAN
    max_durability INTEGER DEFAULT 100,
    repair_skill_id TEXT REFERENCES skill_definitions(id),
    repair_difficulty INTEGER DEFAULT 5,
    repair_cost_base INTEGER DEFAULT 50,

    -- Effects
    passive_effects TEXT, -- JSON
    use_effects TEXT, -- JSON
    equip_effects TEXT, -- JSON

    -- Crafting
    is_craftable INTEGER DEFAULT 0, -- BOOLEAN
    recipe_id TEXT,
    is_component INTEGER DEFAULT 0, -- BOOLEAN
    component_categories TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- WEAPON DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS weapon_definitions (
    id TEXT PRIMARY KEY,
    item_id TEXT UNIQUE NOT NULL REFERENCES item_definitions(id),

    -- Classification
    weapon_class TEXT REFERENCES enum_weapon_class(value),
    weapon_type TEXT,
    damage_type TEXT REFERENCES enum_damage_type(value),
    is_melee INTEGER DEFAULT 0, -- BOOLEAN
    is_ranged INTEGER DEFAULT 0, -- BOOLEAN
    is_throwable INTEGER DEFAULT 0, -- BOOLEAN
    is_smart_weapon INTEGER DEFAULT 0, -- BOOLEAN
    is_tech_weapon INTEGER DEFAULT 0, -- BOOLEAN

    -- Damage
    base_damage_dice TEXT,
    base_damage_flat INTEGER DEFAULT 0,
    damage_scaling_attribute_id TEXT REFERENCES attribute_definitions(id),
    damage_scaling_factor REAL DEFAULT 0.5,
    critical_multiplier REAL DEFAULT 2.0,
    critical_threshold INTEGER DEFAULT 20,
    armor_penetration INTEGER DEFAULT 0,

    -- Range
    range_short_m INTEGER,
    range_medium_m INTEGER,
    range_long_m INTEGER,
    range_penalty_medium INTEGER DEFAULT 2,
    range_penalty_long INTEGER DEFAULT 4,

    -- Rate of Fire
    fire_modes TEXT, -- JSON
    rate_of_fire INTEGER DEFAULT 1,
    burst_size INTEGER DEFAULT 3,
    auto_damage_bonus INTEGER DEFAULT 0,

    -- Ammunition
    ammo_type TEXT,
    magazine_size INTEGER DEFAULT 10,
    reload_time_actions INTEGER DEFAULT 1,
    chambered_round INTEGER DEFAULT 0, -- BOOLEAN

    -- Handling
    accuracy_modifier INTEGER DEFAULT 0,
    recoil INTEGER DEFAULT 0,
    handling_speed INTEGER DEFAULT 50,
    required_hands INTEGER DEFAULT 1,
    required_strength INTEGER DEFAULT 1,

    -- Attachments
    attachment_slots TEXT, -- JSON
    integrated_attachments TEXT, -- JSON

    -- Special
    special_properties TEXT, -- JSON
    smart_link_compatible INTEGER DEFAULT 0, -- BOOLEAN
    tech_charge_shots INTEGER DEFAULT 0,
    unique_mechanics TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- ARMOR DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS armor_definitions (
    id TEXT PRIMARY KEY,
    item_id TEXT UNIQUE NOT NULL REFERENCES item_definitions(id),

    -- Protection
    armor_value INTEGER DEFAULT 0,
    damage_reduction_flat INTEGER DEFAULT 0,
    damage_reduction_percent REAL DEFAULT 0,
    damage_type_resistances TEXT, -- JSON
    damage_type_weaknesses TEXT, -- JSON

    -- Coverage
    body_locations_covered TEXT, -- JSON
    coverage_percentage INTEGER DEFAULT 100,
    vital_protection INTEGER DEFAULT 0, -- BOOLEAN

    -- Mobility Impact
    speed_penalty REAL DEFAULT 0,
    agility_penalty INTEGER DEFAULT 0,
    noise_level INTEGER DEFAULT 0,
    swim_penalty REAL DEFAULT 0,

    -- Properties
    is_powered INTEGER DEFAULT 0, -- BOOLEAN
    power_consumption INTEGER DEFAULT 0,
    environmental_protection TEXT, -- JSON
    special_properties TEXT, -- JSON

    -- Style
    armor_style TEXT,
    concealment INTEGER DEFAULT 0,
    intimidation_bonus INTEGER DEFAULT 0,
    fashion_rating INTEGER DEFAULT 0,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER INVENTORY
-- ============================================

CREATE TABLE IF NOT EXISTS character_inventory (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    item_definition_id TEXT NOT NULL REFERENCES item_definitions(id),
    acquired_at TEXT DEFAULT (datetime('now')),

    -- Location
    storage_location TEXT,
    container_id TEXT REFERENCES character_inventory(id),
    equipped_slot TEXT REFERENCES enum_equipment_slot(value),
    quick_slot INTEGER,

    -- Quantity
    quantity INTEGER DEFAULT 1,
    is_stack INTEGER DEFAULT 0, -- BOOLEAN

    -- State
    current_durability INTEGER,
    current_charges INTEGER,
    current_ammo INTEGER,
    is_damaged INTEGER DEFAULT 0, -- BOOLEAN
    is_broken INTEGER DEFAULT 0, -- BOOLEAN
    is_jammed INTEGER DEFAULT 0, -- BOOLEAN

    -- Customization
    custom_name TEXT,
    custom_description TEXT,
    cosmetic_skin TEXT,
    attachments TEXT, -- JSON
    modifications TEXT, -- JSON

    -- Provenance
    acquired_from TEXT,
    acquired_from_id TEXT,
    original_owner TEXT,
    is_stolen INTEGER DEFAULT 0, -- BOOLEAN
    is_contraband INTEGER DEFAULT 0, -- BOOLEAN

    -- Tracking
    times_used INTEGER DEFAULT 0,
    kills_with INTEGER DEFAULT 0,
    damage_dealt INTEGER DEFAULT 0,

    -- Flags
    is_favorite INTEGER DEFAULT 0, -- BOOLEAN
    is_locked INTEGER DEFAULT 0, -- BOOLEAN
    is_quest_item INTEGER DEFAULT 0, -- BOOLEAN
    sort_order INTEGER DEFAULT 0
);

-- ============================================
-- VEHICLE DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS vehicle_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    manufacturer TEXT,
    model_year INTEGER,
    description TEXT,

    -- Classification
    vehicle_class TEXT REFERENCES enum_vehicle_class(value),
    vehicle_type TEXT,
    size_category TEXT,
    rarity TEXT DEFAULT 'COMMON' REFERENCES enum_rarity(value),

    -- Performance
    top_speed_kmh INTEGER DEFAULT 100,
    acceleration_0_100_seconds REAL DEFAULT 10.0,
    handling_rating INTEGER DEFAULT 50,
    braking_rating INTEGER DEFAULT 50,
    offroad_capability INTEGER DEFAULT 0,

    -- Durability
    max_hull_points INTEGER DEFAULT 100,
    armor_rating INTEGER DEFAULT 0,
    damage_resistances TEXT, -- JSON

    -- Capacity
    passenger_capacity INTEGER DEFAULT 1,
    cargo_capacity_kg REAL DEFAULT 50.0,
    cargo_volume_liters REAL DEFAULT 100.0,
    towing_capacity_kg REAL DEFAULT 0,

    -- Power
    power_source TEXT,
    fuel_capacity REAL DEFAULT 50.0,
    fuel_consumption_per_km REAL DEFAULT 0.1,
    range_km INTEGER DEFAULT 500,
    recharge_time_hours REAL DEFAULT 1.0,

    -- Requirements
    required_tier INTEGER DEFAULT 1,
    required_skill_id TEXT REFERENCES skill_definitions(id),
    required_skill_level INTEGER DEFAULT 1,
    license_required TEXT,

    -- Economy
    base_price INTEGER DEFAULT 10000,
    insurance_cost_monthly INTEGER DEFAULT 100,
    maintenance_cost_monthly INTEGER DEFAULT 50,

    -- Features
    autopilot_level INTEGER DEFAULT 0,
    network_connected INTEGER DEFAULT 1, -- BOOLEAN
    stealth_capable INTEGER DEFAULT 0, -- BOOLEAN
    centaur_compatible INTEGER DEFAULT 0, -- BOOLEAN
    neural_interface_required INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER VEHICLES
-- ============================================

CREATE TABLE IF NOT EXISTS character_vehicles (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    vehicle_definition_id TEXT NOT NULL REFERENCES vehicle_definitions(id),
    acquired_at TEXT DEFAULT (datetime('now')),

    -- Identity
    custom_name TEXT,
    license_plate TEXT,
    vin TEXT,
    is_registered INTEGER DEFAULT 1, -- BOOLEAN

    -- State
    current_location_id TEXT,
    current_coordinates TEXT, -- JSON {lat, lng}
    current_hull_points INTEGER,
    current_fuel REAL,
    odometer_km REAL DEFAULT 0,
    is_damaged INTEGER DEFAULT 0, -- BOOLEAN

    -- Customization
    paint_color_primary TEXT,
    paint_color_secondary TEXT,
    installed_mods TEXT, -- JSON

    -- Ownership
    ownership_type TEXT,
    owned_outright INTEGER DEFAULT 1, -- BOOLEAN
    loan_id TEXT,
    insured INTEGER DEFAULT 0, -- BOOLEAN

    -- Corporate
    corporate_issued INTEGER DEFAULT 0, -- BOOLEAN
    corporate_tracked INTEGER DEFAULT 0, -- BOOLEAN
    transponder_disabled INTEGER DEFAULT 0, -- BOOLEAN

    -- Tracking
    total_deliveries INTEGER DEFAULT 0,
    total_distance_km REAL DEFAULT 0,
    accidents INTEGER DEFAULT 0
);

-- ============================================
-- DRONE DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS drone_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    manufacturer TEXT,
    description TEXT,

    -- Classification
    drone_class TEXT,
    drone_role TEXT,
    size_category TEXT,
    rarity TEXT DEFAULT 'COMMON' REFERENCES enum_rarity(value),

    -- Performance
    max_speed_kmh INTEGER DEFAULT 50,
    acceleration INTEGER DEFAULT 50,
    maneuverability INTEGER DEFAULT 50,
    hover_capable INTEGER DEFAULT 1, -- BOOLEAN
    max_altitude_m INTEGER DEFAULT 100,
    noise_level INTEGER DEFAULT 50,

    -- Durability
    max_hull_points INTEGER DEFAULT 20,
    armor_rating INTEGER DEFAULT 0,
    emp_resistance INTEGER DEFAULT 0,

    -- Power
    battery_capacity_minutes INTEGER DEFAULT 30,
    recharge_time_minutes INTEGER DEFAULT 60,
    solar_capable INTEGER DEFAULT 0, -- BOOLEAN

    -- Payload
    max_payload_kg REAL DEFAULT 1.0,
    cargo_volume_liters REAL DEFAULT 2.0,
    weapon_mounts INTEGER DEFAULT 0,
    tool_mounts INTEGER DEFAULT 1,

    -- Sensors
    sensor_suite TEXT, -- JSON
    stealth_detection INTEGER DEFAULT 0,
    targeting_accuracy INTEGER DEFAULT 50,

    -- Control
    autonomous_level INTEGER DEFAULT 1,
    control_range_km REAL DEFAULT 1.0,
    requires_neural_link INTEGER DEFAULT 0, -- BOOLEAN
    swarm_compatible INTEGER DEFAULT 0, -- BOOLEAN
    max_swarm_size INTEGER DEFAULT 0,

    -- Requirements
    required_tier INTEGER DEFAULT 1,
    required_track_id TEXT REFERENCES tracks(id),
    required_skill_id TEXT REFERENCES skill_definitions(id),
    required_skill_level INTEGER DEFAULT 1,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER DRONES
-- ============================================

CREATE TABLE IF NOT EXISTS character_drones (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    drone_definition_id TEXT NOT NULL REFERENCES drone_definitions(id),
    acquired_at TEXT DEFAULT (datetime('now')),

    -- Identity
    custom_name TEXT,
    serial_number TEXT,
    paint_scheme TEXT, -- JSON

    -- State
    current_state TEXT DEFAULT 'STORED' REFERENCES enum_drone_state(value),
    current_location_id TEXT,
    current_coordinates TEXT, -- JSON
    altitude_m INTEGER DEFAULT 0,
    current_hull_points INTEGER,
    current_battery INTEGER DEFAULT 100,
    is_deployed INTEGER DEFAULT 0, -- BOOLEAN
    is_autonomous INTEGER DEFAULT 0, -- BOOLEAN

    -- Loadout
    equipped_weapons TEXT, -- JSON
    equipped_tools TEXT, -- JSON
    current_cargo TEXT, -- JSON

    -- Swarm
    swarm_id TEXT,
    swarm_role TEXT,
    formation_position INTEGER,

    -- Tracking
    total_flight_hours REAL DEFAULT 0,
    total_missions INTEGER DEFAULT 0,
    successful_missions INTEGER DEFAULT 0,
    times_destroyed INTEGER DEFAULT 0
);

-- ============================================
-- CONSUMABLE DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS consumable_definitions (
    id TEXT PRIMARY KEY,
    item_id TEXT UNIQUE NOT NULL REFERENCES item_definitions(id),

    -- Type
    consumable_type TEXT,
    consumption_method TEXT,
    consumption_time_seconds INTEGER DEFAULT 1,

    -- Effects
    immediate_effects TEXT, -- JSON
    over_time_effects TEXT, -- JSON
    effect_duration_seconds INTEGER DEFAULT 0,
    stacks_with_self INTEGER DEFAULT 0, -- BOOLEAN
    max_stacks INTEGER DEFAULT 1,

    -- Addiction
    addiction_type_id TEXT,
    addiction_risk REAL DEFAULT 0,
    addiction_severity_increase REAL DEFAULT 0,

    -- Overdose
    overdose_threshold INTEGER DEFAULT 10,
    overdose_effects TEXT, -- JSON
    overdose_time_window_hours INTEGER DEFAULT 24,

    -- Detection
    detectable_in_blood INTEGER DEFAULT 1, -- BOOLEAN
    detection_window_hours INTEGER DEFAULT 24,
    is_illegal INTEGER DEFAULT 0, -- BOOLEAN
    illegality_varies_by_location INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_skill_defs_category ON skill_definitions(category);
CREATE INDEX IF NOT EXISTS idx_char_skills_char ON character_skills(character_id);
CREATE INDEX IF NOT EXISTS idx_ability_defs_source ON ability_definitions(source_track_id);
CREATE INDEX IF NOT EXISTS idx_char_abilities_char ON character_abilities(character_id);
CREATE INDEX IF NOT EXISTS idx_item_defs_type ON item_definitions(item_type);
CREATE INDEX IF NOT EXISTS idx_item_defs_rarity ON item_definitions(rarity);
CREATE INDEX IF NOT EXISTS idx_char_inventory_char ON character_inventory(character_id);
CREATE INDEX IF NOT EXISTS idx_char_inventory_equipped ON character_inventory(equipped_slot);
CREATE INDEX IF NOT EXISTS idx_char_vehicles_char ON character_vehicles(character_id);
CREATE INDEX IF NOT EXISTS idx_char_drones_char ON character_drones(character_id);
CREATE INDEX IF NOT EXISTS idx_weapon_defs_class ON weapon_definitions(weapon_class);

-- ############################################################
-- MISSIONS, WORLD, NPCS AND FACTIONS
-- ############################################################

-- ============================================
-- REGIONS
-- ============================================

CREATE TABLE IF NOT EXISTS regions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    lore_description TEXT,

    -- Geography
    parent_region_id TEXT REFERENCES regions(id),
    region_type TEXT REFERENCES enum_region_type(value),
    area_sq_km REAL,
    bounding_box TEXT, -- JSON polygon
    center_coordinates TEXT, -- JSON {lat, lng}

    -- Governance
    controlling_faction_id TEXT,
    law_level INTEGER DEFAULT 5,
    corporate_presence INTEGER DEFAULT 50,
    police_response_time_minutes INTEGER DEFAULT 10,

    -- Demographics
    population INTEGER,
    population_density REAL,
    wealth_level INTEGER DEFAULT 5,
    crime_rate INTEGER DEFAULT 5,

    -- Services
    network_coverage INTEGER DEFAULT 90,
    medical_facility_tier INTEGER DEFAULT 3,
    augment_clinic_tier INTEGER DEFAULT 2,
    black_market_presence INTEGER DEFAULT 20,

    -- Atmosphere
    aesthetic_tags TEXT, -- JSON
    dominant_culture TEXT,
    ambient_danger_level INTEGER DEFAULT 5,
    delivery_demand_level INTEGER DEFAULT 5,

    -- Gameplay
    tier_requirement INTEGER DEFAULT 1,
    has_interstitial_access INTEGER DEFAULT 0, -- BOOLEAN
    restricted_access INTEGER DEFAULT 0, -- BOOLEAN
    access_requirements TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- LOCATIONS
-- ============================================

CREATE TABLE IF NOT EXISTS locations (
    id TEXT PRIMARY KEY,
    code TEXT,
    name TEXT NOT NULL,
    description TEXT,
    flavor_text TEXT,

    -- Hierarchy
    region_id TEXT REFERENCES regions(id),
    parent_location_id TEXT REFERENCES locations(id),
    floor_level INTEGER DEFAULT 0,

    -- Geography
    location_type TEXT REFERENCES enum_location_type(value),
    coordinates TEXT, -- JSON {lat, lng}
    address TEXT,
    entrance_coordinates TEXT, -- JSON
    footprint TEXT, -- JSON polygon
    elevation_m INTEGER DEFAULT 0,

    -- Accessibility
    access_type TEXT REFERENCES enum_access_type(value),
    tier_requirement INTEGER DEFAULT 1,
    faction_requirement_id TEXT,
    reputation_requirement INTEGER DEFAULT 0,
    locked INTEGER DEFAULT 0, -- BOOLEAN
    lock_difficulty INTEGER DEFAULT 5,
    hackable_entrance INTEGER DEFAULT 0, -- BOOLEAN
    hack_difficulty INTEGER DEFAULT 5,

    -- Interior
    is_interior INTEGER DEFAULT 0, -- BOOLEAN
    has_interior INTEGER DEFAULT 0, -- BOOLEAN
    interior_size TEXT,
    sub_locations TEXT, -- JSON

    -- Services
    services_offered TEXT, -- JSON
    vendor_npcs TEXT, -- JSON
    quest_givers TEXT, -- JSON
    respawn_point INTEGER DEFAULT 0, -- BOOLEAN
    fast_travel_point INTEGER DEFAULT 0, -- BOOLEAN

    -- Activity
    hours_open TEXT, -- JSON
    npc_spawn_data TEXT, -- JSON
    ambient_population INTEGER DEFAULT 10,

    -- Corporate
    owning_corporation TEXT,
    security_level INTEGER DEFAULT 0,
    surveillance_level INTEGER DEFAULT 0,

    -- Interstitial
    interstitial_access_point INTEGER DEFAULT 0, -- BOOLEAN
    interstitial_connections TEXT, -- JSON
    interstitial_tier_required INTEGER DEFAULT 5,

    -- State (mutable)
    is_destroyed INTEGER DEFAULT 0, -- BOOLEAN
    current_owner_faction_id TEXT,
    contested INTEGER DEFAULT 0, -- BOOLEAN
    lockdown_active INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- ROUTES
-- ============================================

CREATE TABLE IF NOT EXISTS routes (
    id TEXT PRIMARY KEY,
    name TEXT,

    -- Endpoints
    origin_location_id TEXT REFERENCES locations(id),
    destination_location_id TEXT REFERENCES locations(id),

    -- Path
    route_type TEXT,
    path_coordinates TEXT, -- JSON linestring
    waypoints TEXT, -- JSON
    distance_km REAL,
    elevation_change_m INTEGER DEFAULT 0,

    -- Requirements
    required_vehicle_class TEXT REFERENCES enum_vehicle_class(value),
    required_tier INTEGER DEFAULT 1,
    requires_interstitial INTEGER DEFAULT 0, -- BOOLEAN

    -- Timing
    base_travel_time_minutes REAL,
    traffic_multipliers TEXT, -- JSON by time of day
    optimal_hours TEXT, -- JSON

    -- Conditions
    surface_type TEXT,
    quality_rating INTEGER DEFAULT 5,
    hazard_level INTEGER DEFAULT 0,
    surveillance_level INTEGER DEFAULT 5,

    -- Features
    charging_stations TEXT, -- JSON
    ambush_points TEXT, -- JSON
    is_secret INTEGER DEFAULT 0, -- BOOLEAN
    discovery_tier INTEGER DEFAULT 1,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- FACTIONS
-- ============================================

CREATE TABLE IF NOT EXISTS factions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    short_name TEXT,
    tagline TEXT,
    description TEXT,
    history TEXT,
    goals TEXT,

    -- Classification
    faction_type TEXT REFERENCES enum_faction_type(value),
    faction_size TEXT,
    alignment_corporate INTEGER DEFAULT 0, -- -100 to 100
    alignment_law INTEGER DEFAULT 0, -- -100 to 100
    alignment_violence INTEGER DEFAULT 0, -- -100 to 100

    -- Territory
    headquarters_location_id TEXT REFERENCES locations(id),
    controlled_regions TEXT, -- JSON
    territory_influence TEXT, -- JSON

    -- Resources
    financial_power INTEGER DEFAULT 50,
    military_power INTEGER DEFAULT 50,
    political_power INTEGER DEFAULT 50,
    technological_level INTEGER DEFAULT 50,
    network_capability INTEGER DEFAULT 50,

    -- Relationships
    allied_factions TEXT, -- JSON
    enemy_factions TEXT, -- JSON

    -- Hierarchy
    parent_faction_id TEXT REFERENCES factions(id),
    leadership_structure TEXT,
    leader_npc_id TEXT,

    -- Gameplay
    joinable_by_player INTEGER DEFAULT 0, -- BOOLEAN
    reputation_unlocks TEXT, -- JSON
    exclusive_missions TEXT, -- JSON
    exclusive_vendors TEXT, -- JSON
    exclusive_augments TEXT, -- JSON

    -- Aesthetics
    colors_primary TEXT,
    colors_secondary TEXT,
    symbol_asset TEXT,
    can_be_destroyed INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- NPC DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS npc_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    title TEXT,
    description TEXT,
    background TEXT,

    -- Classification
    npc_type TEXT REFERENCES enum_npc_type(value),
    npc_category TEXT,
    is_unique INTEGER DEFAULT 0, -- BOOLEAN
    is_essential INTEGER DEFAULT 0, -- BOOLEAN
    is_procedural INTEGER DEFAULT 0, -- BOOLEAN

    -- Appearance
    gender TEXT,
    age INTEGER,
    ethnicity TEXT,
    height_cm INTEGER,
    build TEXT,
    distinguishing_features TEXT,
    portrait_asset TEXT,

    -- Personality
    personality_traits TEXT, -- JSON
    speech_patterns TEXT, -- JSON
    mannerisms TEXT,
    likes TEXT, -- JSON
    dislikes TEXT, -- JSON
    goals TEXT, -- JSON

    -- Affiliation
    faction_id TEXT REFERENCES factions(id),
    faction_rank TEXT,
    employer TEXT,
    occupation TEXT,

    -- Location
    home_location_id TEXT REFERENCES locations(id),
    work_location_id TEXT REFERENCES locations(id),
    hangout_locations TEXT, -- JSON
    schedule TEXT, -- JSON

    -- Capabilities
    combat_capable INTEGER DEFAULT 0, -- BOOLEAN
    combat_style TEXT,
    threat_level INTEGER DEFAULT 1,
    skills TEXT, -- JSON
    abilities TEXT, -- JSON
    augments TEXT, -- JSON
    typical_equipment TEXT, -- JSON

    -- Services
    is_vendor INTEGER DEFAULT 0, -- BOOLEAN
    vendor_inventory_id TEXT,
    is_quest_giver INTEGER DEFAULT 0, -- BOOLEAN
    available_quests TEXT, -- JSON
    is_trainer INTEGER DEFAULT 0, -- BOOLEAN
    trainable_skills TEXT, -- JSON

    -- Dialogue
    greeting_dialogue_id TEXT,
    ambient_dialogue TEXT, -- JSON

    -- Narrative
    story_importance INTEGER DEFAULT 0,
    romance_option INTEGER DEFAULT 0, -- BOOLEAN
    killable_by_player INTEGER DEFAULT 1, -- BOOLEAN
    death_consequence TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- NPC INSTANCES (Per Save)
-- ============================================

CREATE TABLE IF NOT EXISTS npc_instances (
    id TEXT PRIMARY KEY,
    npc_definition_id TEXT NOT NULL REFERENCES npc_definitions(id),
    save_id TEXT,

    -- State
    is_alive INTEGER DEFAULT 1, -- BOOLEAN
    is_active INTEGER DEFAULT 1, -- BOOLEAN
    current_health INTEGER,
    current_location_id TEXT REFERENCES locations(id),
    current_activity TEXT,

    -- Relationship
    relationship_with_player INTEGER DEFAULT 0, -- -100 to 100
    trust_level INTEGER DEFAULT 50,
    fear_level INTEGER DEFAULT 0,
    respect_level INTEGER DEFAULT 50,
    romantic_interest INTEGER DEFAULT 0,
    times_met INTEGER DEFAULT 0,
    last_interaction TEXT,

    -- Dialogue State
    dialogue_flags TEXT, -- JSON
    topics_discussed TEXT, -- JSON
    secrets_revealed TEXT, -- JSON
    favors_owed TEXT, -- JSON

    -- Quest State
    quests_given TEXT, -- JSON
    quests_completed TEXT, -- JSON

    -- Memory
    memories_of_player TEXT, -- JSON
    witnessed_events TEXT, -- JSON
    grudges TEXT, -- JSON
    gratitudes TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER REPUTATIONS
-- ============================================

CREATE TABLE IF NOT EXISTS character_reputations (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    faction_id TEXT NOT NULL REFERENCES factions(id),

    -- Value
    current_value INTEGER DEFAULT 0, -- -100 to 100
    displayed_value INTEGER DEFAULT 0,
    hidden_value INTEGER DEFAULT 0,

    -- Thresholds
    current_tier TEXT REFERENCES enum_reputation_tier(value),
    xp_in_tier INTEGER DEFAULT 0,
    xp_to_next_tier INTEGER,

    -- History
    peak_value INTEGER DEFAULT 0,
    lowest_value INTEGER DEFAULT 0,
    total_gained INTEGER DEFAULT 0,
    total_lost INTEGER DEFAULT 0,
    last_change TEXT,

    -- Unlocks
    current_perks TEXT, -- JSON
    available_missions TEXT, -- JSON
    unlocked_vendors TEXT, -- JSON

    -- Status
    is_member INTEGER DEFAULT 0, -- BOOLEAN
    member_rank TEXT,
    marked_for_death INTEGER DEFAULT 0, -- BOOLEAN
    bounty_amount INTEGER DEFAULT 0,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),

    UNIQUE(character_id, faction_id)
);

-- ============================================
-- MISSION DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS mission_definitions (
    id TEXT PRIMARY KEY,
    code TEXT,
    name TEXT NOT NULL,
    description TEXT,
    briefing_text TEXT,
    debrief_success_text TEXT,
    debrief_failure_text TEXT,

    -- Classification
    mission_type TEXT REFERENCES enum_mission_type(value),
    mission_category TEXT,
    difficulty_rating INTEGER DEFAULT 5,
    tier_requirement INTEGER DEFAULT 1,
    is_story_mission INTEGER DEFAULT 0, -- BOOLEAN
    is_repeatable INTEGER DEFAULT 0, -- BOOLEAN
    is_procedural INTEGER DEFAULT 0, -- BOOLEAN

    -- Source
    source_type TEXT,
    source_faction_id TEXT REFERENCES factions(id),
    source_npc_id TEXT REFERENCES npc_definitions(id),
    source_location_id TEXT REFERENCES locations(id),

    -- Location
    origin_location_id TEXT REFERENCES locations(id),
    destination_location_id TEXT REFERENCES locations(id),
    waypoint_locations TEXT, -- JSON
    location_constraints TEXT, -- JSON

    -- Time
    time_limit_minutes INTEGER,
    optimal_time_minutes INTEGER,
    window_start_time TEXT,
    window_end_time TEXT,
    window_days TEXT, -- JSON

    -- Cargo
    cargo_type TEXT REFERENCES enum_cargo_type(value),
    cargo_item_id TEXT REFERENCES item_definitions(id),
    cargo_weight_kg REAL,
    cargo_fragility INTEGER DEFAULT 0,
    cargo_perishable INTEGER DEFAULT 0, -- BOOLEAN
    cargo_hazardous INTEGER DEFAULT 0, -- BOOLEAN
    cargo_illegal INTEGER DEFAULT 0, -- BOOLEAN
    cargo_value INTEGER DEFAULT 0,

    -- Requirements
    required_track_id TEXT REFERENCES tracks(id),
    required_specialization_id TEXT REFERENCES specializations(id),
    required_skills TEXT, -- JSON
    required_equipment TEXT, -- JSON
    required_vehicle_class TEXT REFERENCES enum_vehicle_class(value),
    required_reputation TEXT, -- JSON
    prerequisite_missions TEXT, -- JSON

    -- Rewards
    base_pay INTEGER DEFAULT 100,
    time_bonus_per_minute INTEGER DEFAULT 0,
    xp_reward INTEGER DEFAULT 10,
    rating_reward REAL DEFAULT 0.01,
    reputation_rewards TEXT, -- JSON
    item_rewards TEXT, -- JSON

    -- Penalties
    failure_rating_penalty REAL DEFAULT 0.05,
    failure_reputation_penalty TEXT, -- JSON
    late_penalty_per_minute INTEGER DEFAULT 0,
    damage_penalty_per_percent INTEGER DEFAULT 0,

    -- Complications
    possible_complications TEXT, -- JSON
    guaranteed_complications TEXT, -- JSON
    complication_scaling REAL DEFAULT 1.0,

    -- Flags
    affects_main_story INTEGER DEFAULT 0, -- BOOLEAN
    point_of_no_return INTEGER DEFAULT 0, -- BOOLEAN
    algorithm_assigns INTEGER DEFAULT 1, -- BOOLEAN
    hidden_until_discovered INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),

    distance_km REAL DEFAULT NULL
);

-- ============================================
-- MISSION OBJECTIVES
-- ============================================

CREATE TABLE IF NOT EXISTS mission_objectives (
    id TEXT PRIMARY KEY,
    mission_definition_id TEXT NOT NULL REFERENCES mission_definitions(id),
    sequence_order INTEGER DEFAULT 0,

    -- Description
    title TEXT NOT NULL,
    description TEXT,
    hint_text TEXT,
    completion_text TEXT,

    -- Type
    objective_type TEXT,
    is_optional INTEGER DEFAULT 0, -- BOOLEAN
    is_hidden INTEGER DEFAULT 0, -- BOOLEAN
    is_bonus INTEGER DEFAULT 0, -- BOOLEAN

    -- Target
    target_location_id TEXT REFERENCES locations(id),
    target_npc_id TEXT REFERENCES npc_definitions(id),
    target_item_id TEXT REFERENCES item_definitions(id),
    target_coordinates TEXT, -- JSON
    target_quantity INTEGER DEFAULT 1,

    -- Conditions
    completion_conditions TEXT, -- JSON
    failure_conditions TEXT, -- JSON
    time_limit_seconds INTEGER,

    -- Rewards
    completion_xp INTEGER DEFAULT 0,
    completion_creds INTEGER DEFAULT 0,
    completion_items TEXT, -- JSON

    -- Branching
    leads_to_objectives TEXT, -- JSON
    mutually_exclusive_with TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- COMPLICATION DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS complication_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    announcement_text TEXT,

    -- Classification
    complication_type TEXT,
    severity INTEGER DEFAULT 3,
    is_combat INTEGER DEFAULT 0, -- BOOLEAN
    is_timed INTEGER DEFAULT 0, -- BOOLEAN

    -- Triggers
    trigger_condition TEXT,
    trigger_chance_base REAL DEFAULT 0.1,
    trigger_chance_modifiers TEXT, -- JSON
    min_tier INTEGER DEFAULT 1,
    max_tier INTEGER DEFAULT 10,

    -- Effects
    effects_on_trigger TEXT, -- JSON
    effects_on_resolve TEXT, -- JSON
    effects_on_fail TEXT, -- JSON
    time_limit_seconds INTEGER,

    -- Resolution
    resolution_options TEXT, -- JSON
    can_be_prevented INTEGER DEFAULT 1, -- BOOLEAN
    prevention_methods TEXT, -- JSON

    -- Impact
    rating_penalty_unresolved REAL DEFAULT 0.01,
    cargo_damage_risk INTEGER DEFAULT 0,
    time_penalty_minutes INTEGER DEFAULT 0,
    combat_encounter_id TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER MISSIONS (Active)
-- ============================================

CREATE TABLE IF NOT EXISTS character_missions (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    mission_definition_id TEXT NOT NULL REFERENCES mission_definitions(id),
    accepted_at TEXT DEFAULT (datetime('now')),

    -- State
    status TEXT DEFAULT 'ACCEPTED' REFERENCES enum_mission_status(value),
    current_stage INTEGER DEFAULT 0,
    current_objective_id TEXT REFERENCES mission_objectives(id),

    -- Location
    actual_origin_id TEXT REFERENCES locations(id),
    actual_destination_id TEXT REFERENCES locations(id),
    current_waypoint_index INTEGER DEFAULT 0,
    current_location_id TEXT REFERENCES locations(id),

    -- Cargo
    cargo_item_instance_id TEXT REFERENCES character_inventory(id),
    cargo_current_condition INTEGER DEFAULT 100,
    cargo_temperature REAL,

    -- Time
    deadline TEXT,
    time_remaining_seconds INTEGER,
    started_travel_at TEXT,
    actual_arrival TEXT,

    -- Complications
    active_complications TEXT, -- JSON
    resolved_complications TEXT, -- JSON
    complication_damage INTEGER DEFAULT 0,

    -- Outcome
    completed_at TEXT,
    completion_rating TEXT,
    final_pay INTEGER,
    bonus_earned INTEGER DEFAULT 0,
    penalties_incurred INTEGER DEFAULT 0,
    xp_earned INTEGER DEFAULT 0,
    rating_change REAL DEFAULT 0,

    -- Tracking
    distance_traveled_km REAL DEFAULT 0,
    time_elapsed_seconds INTEGER DEFAULT 0,
    fuel_consumed REAL DEFAULT 0,
    choices_made TEXT, -- JSON
    narrative_flags_set TEXT, -- JSON

    -- The run in progress
    started_at TEXT,
    time_limit_minutes INTEGER,
    current_state TEXT, -- JSON
    customer_rating INTEGER
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_regions_parent ON regions(parent_region_id);
CREATE INDEX IF NOT EXISTS idx_regions_type ON regions(region_type);
CREATE INDEX IF NOT EXISTS idx_locations_region ON locations(region_id);
CREATE INDEX IF NOT EXISTS idx_locations_type ON locations(location_type);
CREATE INDEX IF NOT EXISTS idx_locations_parent ON locations(parent_location_id);
CREATE INDEX IF NOT EXISTS idx_routes_origin ON routes(origin_location_id);
CREATE INDEX IF NOT EXISTS idx_routes_dest ON routes(destination_location_id);
CREATE INDEX IF NOT EXISTS idx_factions_type ON factions(faction_type);
CREATE INDEX IF NOT EXISTS idx_npc_defs_type ON npc_definitions(npc_type);
CREATE INDEX IF NOT EXISTS idx_npc_defs_faction ON npc_definitions(faction_id);
CREATE INDEX IF NOT EXISTS idx_npc_instances_def ON npc_instances(npc_definition_id);
CREATE INDEX IF NOT EXISTS idx_npc_instances_save ON npc_instances(save_id);
CREATE INDEX IF NOT EXISTS idx_char_reps_char ON character_reputations(character_id);
CREATE INDEX IF NOT EXISTS idx_char_reps_faction ON character_reputations(faction_id);
CREATE INDEX IF NOT EXISTS idx_mission_defs_type ON mission_definitions(mission_type);
CREATE INDEX IF NOT EXISTS idx_mission_defs_tier ON mission_definitions(tier_requirement);
CREATE INDEX IF NOT EXISTS idx_mission_objs_mission ON mission_objectives(mission_definition_id);
CREATE INDEX IF NOT EXISTS idx_char_missions_char ON character_missions(character_id);
CREATE INDEX IF NOT EXISTS idx_char_missions_status ON character_missions(status);

-- ############################################################
-- ECONOMY
-- ############################################################

-- ============================================
-- CURRENCY DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS currency_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    symbol TEXT,
    description TEXT,

    -- Type
    currency_type TEXT REFERENCES enum_currency_type(value),
    is_primary INTEGER DEFAULT 0, -- BOOLEAN
    is_tradeable INTEGER DEFAULT 1, -- BOOLEAN
    is_physical INTEGER DEFAULT 0, -- BOOLEAN

    -- Conversion
    exchange_rate_to_primary REAL DEFAULT 1.0,
    exchange_rate_volatile INTEGER DEFAULT 0, -- BOOLEAN
    exchange_rate_range TEXT, -- JSON {min, max}

    -- Restrictions
    faction_specific_id TEXT REFERENCES factions(id),
    region_specific_id TEXT REFERENCES regions(id),
    tier_required INTEGER DEFAULT 1,
    illegal INTEGER DEFAULT 0, -- BOOLEAN

    -- Limits
    max_carry_physical INTEGER,
    max_account_balance INTEGER,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER FINANCES
-- ============================================

CREATE TABLE IF NOT EXISTS character_finances (
    id TEXT PRIMARY KEY,
    character_id TEXT UNIQUE NOT NULL REFERENCES characters(id) ON DELETE CASCADE,

    -- Balances
    primary_currency_balance INTEGER DEFAULT 0,
    currency_balances TEXT, -- JSON {currency_id: amount}
    physical_currency_on_person TEXT, -- JSON

    -- Accounts
    bank_accounts TEXT, -- JSON
    crypto_wallets TEXT, -- JSON
    hidden_stashes TEXT, -- JSON

    -- Income
    total_earned_career INTEGER DEFAULT 0,
    income_this_month INTEGER DEFAULT 0,
    income_sources TEXT, -- JSON
    average_delivery_pay INTEGER DEFAULT 0,

    -- Expenses
    total_spent_career INTEGER DEFAULT 0,
    expenses_this_month INTEGER DEFAULT 0,
    recurring_expenses TEXT, -- JSON

    -- Debt
    total_debt INTEGER DEFAULT 0,
    active_debts TEXT, -- JSON
    debt_to_income_ratio REAL DEFAULT 0,

    -- Credit
    credit_score INTEGER DEFAULT 500,
    credit_limit INTEGER DEFAULT 1000,
    credit_utilized INTEGER DEFAULT 0,

    -- Insurance
    health_insurance_active INTEGER DEFAULT 0, -- BOOLEAN
    vehicle_insurance_active INTEGER DEFAULT 0, -- BOOLEAN
    insurance_monthly_cost INTEGER DEFAULT 0,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- FINANCIAL TRANSACTIONS
-- ============================================

CREATE TABLE IF NOT EXISTS financial_transactions (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    occurred_at TEXT DEFAULT (datetime('now')),

    -- Transaction
    transaction_type TEXT REFERENCES enum_transaction_type(value),
    currency_id TEXT REFERENCES currency_definitions(id),
    amount INTEGER NOT NULL,
    is_income INTEGER DEFAULT 0, -- BOOLEAN
    balance_after INTEGER,

    -- Source/Destination
    source_type TEXT,
    source_id TEXT,
    source_name TEXT,
    destination_type TEXT,
    destination_id TEXT,
    destination_name TEXT,

    -- Details
    description TEXT,
    category TEXT,
    receipt_number TEXT,
    tax_relevant INTEGER DEFAULT 0, -- BOOLEAN

    -- Traceability
    is_anonymous INTEGER DEFAULT 0, -- BOOLEAN
    is_legal INTEGER DEFAULT 1, -- BOOLEAN
    traceable INTEGER DEFAULT 1, -- BOOLEAN
    corporate_visible INTEGER DEFAULT 1, -- BOOLEAN

    -- Related
    related_mission_id TEXT REFERENCES mission_definitions(id),
    related_item_id TEXT REFERENCES item_definitions(id),
    related_npc_id TEXT REFERENCES npc_definitions(id),
    related_contract_id TEXT
);

-- ============================================
-- VENDOR INVENTORIES
-- ============================================

CREATE TABLE IF NOT EXISTS vendor_inventories (
    id TEXT PRIMARY KEY,
    vendor_npc_id TEXT REFERENCES npc_definitions(id),
    location_id TEXT REFERENCES locations(id),

    -- Type
    vendor_type TEXT,
    specialization TEXT,
    quality_tier_min INTEGER DEFAULT 1,
    quality_tier_max INTEGER DEFAULT 3,

    -- Inventory
    base_inventory TEXT, -- JSON
    rotating_inventory TEXT, -- JSON
    limited_stock TEXT, -- JSON
    black_market_inventory TEXT, -- JSON

    -- Pricing
    buy_price_modifier REAL DEFAULT 1.0,
    sell_price_modifier REAL DEFAULT 0.5,
    haggle_difficulty INTEGER DEFAULT 5,
    accepts_stolen INTEGER DEFAULT 0, -- BOOLEAN
    accepts_contraband INTEGER DEFAULT 0, -- BOOLEAN

    -- Requirements
    reputation_required INTEGER DEFAULT 0,
    faction_required_id TEXT REFERENCES factions(id),
    tier_required INTEGER DEFAULT 1,

    -- Refresh
    restock_frequency_hours INTEGER DEFAULT 24,
    last_restock TEXT,
    restock_seed INTEGER,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CONTRACT DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS contract_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    legal_text TEXT,

    -- Type
    contract_type TEXT,
    issuer_type TEXT,
    issuer_faction_id TEXT REFERENCES factions(id),

    -- Terms
    duration_type TEXT,
    duration_value INTEGER,
    renewable INTEGER DEFAULT 0, -- BOOLEAN
    termination_conditions TEXT, -- JSON
    early_termination_penalty INTEGER DEFAULT 0,

    -- Obligations
    player_obligations TEXT, -- JSON
    issuer_obligations TEXT, -- JSON
    performance_metrics TEXT, -- JSON

    -- Benefits
    compensation TEXT, -- JSON
    benefits_granted TEXT, -- JSON
    access_granted TEXT, -- JSON
    discounts_granted TEXT, -- JSON

    -- Restrictions
    exclusivity_clauses TEXT, -- JSON
    non_compete_clauses TEXT, -- JSON
    restricted_activities TEXT, -- JSON
    required_availability INTEGER DEFAULT 0,

    -- Tracking
    has_tracking_requirements INTEGER DEFAULT 0, -- BOOLEAN
    gps_tracking_required INTEGER DEFAULT 0, -- BOOLEAN
    performance_reviews_frequency INTEGER DEFAULT 0,

    -- Fine Print
    hidden_clauses TEXT, -- JSON
    hidden_reveal_condition TEXT,
    corporate_override_clause INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER CONTRACTS
-- ============================================

CREATE TABLE IF NOT EXISTS character_contracts (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    contract_definition_id TEXT NOT NULL REFERENCES contract_definitions(id),
    signed_at TEXT DEFAULT (datetime('now')),

    -- Parties
    issuer_npc_id TEXT REFERENCES npc_definitions(id),
    issuer_faction_id TEXT REFERENCES factions(id),

    -- Terms
    custom_terms TEXT, -- JSON
    start_date TEXT,
    end_date TEXT,
    auto_renew INTEGER DEFAULT 0, -- BOOLEAN

    -- State
    status TEXT DEFAULT 'ACTIVE' REFERENCES enum_contract_status(value),
    current_performance_score INTEGER DEFAULT 100,
    violations_count INTEGER DEFAULT 0,
    warnings_count INTEGER DEFAULT 0,

    -- Payments
    total_paid_to_player INTEGER DEFAULT 0,
    total_paid_by_player INTEGER DEFAULT 0,
    next_payment_date TEXT,
    next_payment_amount INTEGER DEFAULT 0,

    -- Reviews
    last_review_date TEXT,
    next_review_date TEXT,
    review_score INTEGER,

    -- Termination
    terminated_at TEXT,
    termination_reason TEXT,
    termination_initiated_by TEXT,
    termination_penalty_paid INTEGER DEFAULT 0,

    -- Hidden
    hidden_clauses_revealed TEXT, -- JSON
    corporate_override_invoked INTEGER DEFAULT 0 -- BOOLEAN
);

-- ============================================
-- DEBTS
-- ============================================

CREATE TABLE IF NOT EXISTS debts (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now')),

    -- Creditor
    creditor_type TEXT,
    creditor_npc_id TEXT REFERENCES npc_definitions(id),
    creditor_faction_id TEXT REFERENCES factions(id),
    creditor_name TEXT,

    -- Principal
    original_amount INTEGER NOT NULL,
    current_balance INTEGER NOT NULL,
    currency_id TEXT REFERENCES currency_definitions(id),

    -- Terms
    interest_rate_annual REAL DEFAULT 0.1,
    interest_type TEXT,
    payment_frequency TEXT,
    minimum_payment INTEGER DEFAULT 0,
    payment_due_day INTEGER DEFAULT 1,

    -- Collateral
    is_secured INTEGER DEFAULT 0, -- BOOLEAN
    collateral_type TEXT,
    collateral_item_id TEXT REFERENCES character_inventory(id),
    collateral_value INTEGER DEFAULT 0,

    -- State
    status TEXT DEFAULT 'CURRENT' REFERENCES enum_debt_status(value),
    payments_made INTEGER DEFAULT 0,
    payments_missed INTEGER DEFAULT 0,
    total_paid INTEGER DEFAULT 0,
    total_interest_paid INTEGER DEFAULT 0,

    -- Dates
    start_date TEXT,
    maturity_date TEXT,
    last_payment_date TEXT,
    next_payment_due TEXT,

    -- Consequences
    collection_started INTEGER DEFAULT 0, -- BOOLEAN
    collection_agency TEXT,
    legal_action_pending INTEGER DEFAULT 0, -- BOOLEAN
    garnishment_active INTEGER DEFAULT 0, -- BOOLEAN
    garnishment_percentage REAL DEFAULT 0,

    -- Forgiveness
    partial_forgiveness INTEGER DEFAULT 0,
    forgiveness_conditions TEXT,
    can_be_worked_off INTEGER DEFAULT 0 -- BOOLEAN
);

-- ============================================
-- BLACK MARKET CONTACTS
-- ============================================

CREATE TABLE IF NOT EXISTS black_market_contacts (
    id TEXT PRIMARY KEY,
    npc_id TEXT REFERENCES npc_definitions(id),
    location_id TEXT REFERENCES locations(id),

    -- Type
    contact_type TEXT,
    specialization TEXT,
    reliability_rating INTEGER DEFAULT 50,
    danger_rating INTEGER DEFAULT 50,

    -- Requirements
    discovery_method TEXT,
    required_tier INTEGER DEFAULT 3,
    required_reputation TEXT, -- JSON
    introduction_needed INTEGER DEFAULT 1, -- BOOLEAN
    introduction_npc_id TEXT REFERENCES npc_definitions(id),
    trust_threshold INTEGER DEFAULT 0,

    -- Inventory
    inventory_tier_min INTEGER DEFAULT 1,
    inventory_tier_max INTEGER DEFAULT 3,
    specialization_items TEXT, -- JSON
    has_prototype_access INTEGER DEFAULT 0, -- BOOLEAN
    has_corrupted_access INTEGER DEFAULT 0, -- BOOLEAN

    -- Services
    services_offered TEXT, -- JSON
    installs_augments INTEGER DEFAULT 0, -- BOOLEAN
    install_quality_range TEXT, -- JSON
    removes_tracking INTEGER DEFAULT 0, -- BOOLEAN
    fences_goods INTEGER DEFAULT 0, -- BOOLEAN
    fence_rate REAL DEFAULT 0.3,

    -- Pricing
    base_price_modifier REAL DEFAULT 1.5,
    accepts_alternative_payment TEXT, -- JSON
    extends_credit INTEGER DEFAULT 0, -- BOOLEAN
    credit_terms TEXT, -- JSON

    -- Risks
    raid_chance_base REAL DEFAULT 0.01,
    informant_chance REAL DEFAULT 0.01,
    scam_chance REAL DEFAULT 0.01,
    corporate_monitored INTEGER DEFAULT 0, -- BOOLEAN

    -- State
    is_available INTEGER DEFAULT 1, -- BOOLEAN
    availability_schedule TEXT, -- JSON
    last_inventory_refresh TEXT,
    heat_level INTEGER DEFAULT 0,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- BLACK MARKET INVENTORIES
-- ============================================

CREATE TABLE IF NOT EXISTS black_market_inventories (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL REFERENCES black_market_contacts(id),
    generated_at TEXT DEFAULT (datetime('now')),
    expires_at TEXT,
    seed INTEGER,

    -- Items
    available_items TEXT, -- JSON array

    -- Services
    available_services TEXT, -- JSON array

    -- Special
    special_offers TEXT, -- JSON
    whispered_rumors TEXT, -- JSON
    upcoming_shipments TEXT -- JSON
);

-- ============================================
-- BLACK MARKET TRANSACTIONS
-- ============================================

CREATE TABLE IF NOT EXISTS black_market_transactions (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    contact_id TEXT NOT NULL REFERENCES black_market_contacts(id),
    occurred_at TEXT DEFAULT (datetime('now')),

    -- Transaction
    transaction_type TEXT,
    items_involved TEXT, -- JSON
    services_rendered TEXT, -- JSON
    total_price INTEGER DEFAULT 0,
    payment_method TEXT,

    -- Outcome
    outcome TEXT,
    items_received TEXT, -- JSON
    services_completed TEXT, -- JSON
    complications TEXT, -- JSON

    -- Risk Results
    detected_by_corporate INTEGER DEFAULT 0, -- BOOLEAN
    detected_by_police INTEGER DEFAULT 0, -- BOOLEAN
    rating_penalty REAL DEFAULT 0,
    heat_generated INTEGER DEFAULT 0,

    -- Relationship
    trust_change INTEGER DEFAULT 0,
    contact_satisfaction INTEGER DEFAULT 50,
    future_discount_earned REAL DEFAULT 0
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_char_finances_char ON character_finances(character_id);
CREATE INDEX IF NOT EXISTS idx_fin_trans_char ON financial_transactions(character_id);
CREATE INDEX IF NOT EXISTS idx_fin_trans_type ON financial_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_vendor_inv_loc ON vendor_inventories(location_id);
CREATE INDEX IF NOT EXISTS idx_char_contracts_char ON character_contracts(character_id);
CREATE INDEX IF NOT EXISTS idx_char_contracts_status ON character_contracts(status);
CREATE INDEX IF NOT EXISTS idx_debts_char ON debts(character_id);
CREATE INDEX IF NOT EXISTS idx_debts_status ON debts(status);
CREATE INDEX IF NOT EXISTS idx_bm_contacts_loc ON black_market_contacts(location_id);
CREATE INDEX IF NOT EXISTS idx_bm_trans_char ON black_market_transactions(character_id);

-- ############################################################
-- COMBAT
-- ############################################################

-- ============================================
-- DAMAGE TYPE DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS damage_type_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Properties
    is_physical INTEGER DEFAULT 0, -- BOOLEAN
    is_energy INTEGER DEFAULT 0, -- BOOLEAN
    is_elemental INTEGER DEFAULT 0, -- BOOLEAN
    is_exotic INTEGER DEFAULT 0, -- BOOLEAN

    -- Armor Interaction
    armor_effectiveness REAL DEFAULT 1.0,
    shield_effectiveness REAL DEFAULT 1.0,

    -- Special
    can_crit INTEGER DEFAULT 1, -- BOOLEAN
    leaves_status_id TEXT,
    environmental_source INTEGER DEFAULT 0, -- BOOLEAN

    -- Resistance Source
    common_resistances TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- COMBAT ARENAS
-- ============================================

CREATE TABLE IF NOT EXISTS combat_arenas (
    id TEXT PRIMARY KEY,
    location_id TEXT REFERENCES locations(id),
    name TEXT,

    -- Dimensions
    width_m INTEGER DEFAULT 50,
    height_m INTEGER DEFAULT 50,
    grid_size_m REAL DEFAULT 1.0,

    -- Terrain
    terrain_map TEXT, -- JSON
    elevation_map TEXT, -- JSON
    cover_points TEXT, -- JSON
    hazard_zones TEXT, -- JSON

    -- Spawns
    player_spawn_points TEXT, -- JSON
    enemy_spawn_points TEXT, -- JSON
    reinforcement_points TEXT, -- JSON

    -- Interactables
    interactable_objects TEXT, -- JSON
    destructibles TEXT, -- JSON
    hackable_objects TEXT, -- JSON

    -- Environment
    lighting_level INTEGER DEFAULT 50,
    ambient_hazards TEXT, -- JSON
    weather_effects TEXT, -- JSON
    noise_level INTEGER DEFAULT 50,

    -- Vertical
    has_multiple_levels INTEGER DEFAULT 0, -- BOOLEAN
    level_connections TEXT, -- JSON
    fall_damage_enabled INTEGER DEFAULT 1, -- BOOLEAN

    -- AI Hints
    patrol_routes TEXT, -- JSON
    sniper_positions TEXT, -- JSON
    flanking_routes TEXT, -- JSON
    retreat_routes TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- COMBAT ENCOUNTERS
-- ============================================

CREATE TABLE IF NOT EXISTS combat_encounters (
    id TEXT PRIMARY KEY,
    name TEXT,
    description TEXT,

    -- Type
    encounter_type TEXT,
    difficulty_rating INTEGER DEFAULT 5,
    is_scripted INTEGER DEFAULT 0, -- BOOLEAN
    is_avoidable INTEGER DEFAULT 1, -- BOOLEAN

    -- Location
    location_id TEXT REFERENCES locations(id),
    combat_arena_id TEXT REFERENCES combat_arenas(id),
    environment_modifiers TEXT, -- JSON

    -- Enemies
    enemy_spawn_groups TEXT, -- JSON
    boss_npc_id TEXT REFERENCES npc_definitions(id),

    -- Objectives
    primary_objective TEXT,
    optional_objectives TEXT, -- JSON
    failure_conditions TEXT, -- JSON
    time_limit_seconds INTEGER,

    -- Rewards
    xp_reward INTEGER DEFAULT 0,
    cred_reward INTEGER DEFAULT 0,
    item_drops TEXT, -- JSON
    special_rewards TEXT, -- JSON

    -- Consequences
    retreat_possible INTEGER DEFAULT 1, -- BOOLEAN
    retreat_penalty TEXT, -- JSON
    death_consequence TEXT,
    narrative_impact TEXT, -- JSON

    -- AI Settings
    enemy_ai_profile TEXT,
    enemy_coordination INTEGER DEFAULT 50,
    enemy_morale_enabled INTEGER DEFAULT 1, -- BOOLEAN
    surrender_possible INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- COMBAT ACTION DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS combat_action_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Type
    action_type TEXT,
    action_cost INTEGER DEFAULT 1,
    is_free_action INTEGER DEFAULT 0, -- BOOLEAN
    is_reaction INTEGER DEFAULT 0, -- BOOLEAN

    -- Requirements
    requires_weapon_type TEXT, -- JSON
    requires_ability_id TEXT REFERENCES ability_definitions(id),
    requires_augment_id TEXT REFERENCES augment_definitions(id),
    min_attribute TEXT, -- JSON
    requires_stance TEXT,

    -- Targeting
    target_type TEXT,
    target_count INTEGER DEFAULT 1,
    range_min_m INTEGER DEFAULT 0,
    range_max_m INTEGER,
    requires_los INTEGER DEFAULT 1, -- BOOLEAN
    area_of_effect TEXT, -- JSON

    -- Effects
    damage_formula TEXT,
    damage_type TEXT REFERENCES enum_damage_type(value),
    status_effects TEXT, -- JSON
    knockback INTEGER DEFAULT 0,
    special_effects TEXT, -- JSON

    -- Modifiers
    accuracy_modifier INTEGER DEFAULT 0,
    critical_chance_modifier INTEGER DEFAULT 0,
    critical_damage_modifier REAL DEFAULT 1.0,

    -- Animation
    animation_id TEXT,
    sound_effect_id TEXT,
    visual_effect_id TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- COMBAT INSTANCES (Active)
-- ============================================

CREATE TABLE IF NOT EXISTS combat_instances (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    encounter_id TEXT REFERENCES combat_encounters(id),
    started_at TEXT DEFAULT (datetime('now')),

    -- State
    status TEXT DEFAULT 'INITIALIZING' REFERENCES enum_combat_status(value),
    current_round INTEGER DEFAULT 1,
    current_turn_entity_id TEXT,
    turn_order TEXT, -- JSON

    -- Participants
    player_participants TEXT, -- JSON
    enemy_participants TEXT, -- JSON
    neutral_participants TEXT, -- JSON
    reinforcements_called INTEGER DEFAULT 0, -- BOOLEAN

    -- Tracking
    damage_dealt_by_player INTEGER DEFAULT 0,
    damage_taken_by_player INTEGER DEFAULT 0,
    enemies_defeated INTEGER DEFAULT 0,
    allies_lost INTEGER DEFAULT 0,
    rounds_elapsed INTEGER DEFAULT 0,
    time_elapsed_seconds INTEGER DEFAULT 0,

    -- Resources Used
    ammo_expended TEXT, -- JSON
    items_used TEXT, -- JSON
    abilities_used TEXT, -- JSON
    health_items_used INTEGER DEFAULT 0,

    -- Outcome
    ended_at TEXT,
    outcome TEXT,
    objectives_completed TEXT, -- JSON
    loot_dropped TEXT, -- JSON
    xp_earned INTEGER DEFAULT 0,
    special_achievements TEXT, -- JSON

    -- Replay
    action_log TEXT, -- JSON
    replay_seed INTEGER
);

-- ============================================
-- CONDITION DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS condition_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    icon_asset TEXT,

    -- Classification
    condition_type TEXT REFERENCES enum_condition_type(value),
    severity INTEGER DEFAULT 1,
    is_positive INTEGER DEFAULT 0, -- BOOLEAN
    is_visible INTEGER DEFAULT 1, -- BOOLEAN
    is_dispellable INTEGER DEFAULT 1, -- BOOLEAN

    -- Duration
    duration_type TEXT,
    default_duration_seconds INTEGER DEFAULT 60,
    can_stack_duration INTEGER DEFAULT 0, -- BOOLEAN

    -- Stacking
    stacks INTEGER DEFAULT 0, -- BOOLEAN
    max_stacks INTEGER DEFAULT 1,
    stack_behavior TEXT,

    -- Effects
    stat_modifiers TEXT, -- JSON
    attribute_modifiers TEXT, -- JSON
    damage_over_time TEXT, -- JSON
    healing_over_time TEXT, -- JSON
    movement_modifier REAL DEFAULT 1.0,
    action_restrictions TEXT, -- JSON
    special_effects TEXT, -- JSON

    -- Triggers
    on_apply_effect TEXT, -- JSON
    on_expire_effect TEXT, -- JSON
    on_tick_effect TEXT, -- JSON
    on_stack_effect TEXT, -- JSON

    -- Removal
    removal_conditions TEXT, -- JSON
    cleanse_types TEXT, -- JSON
    immunity_after_removal INTEGER DEFAULT 0,

    -- Sources
    typical_sources TEXT, -- JSON
    augment_mitigation TEXT, -- JSON
    skill_mitigation_id TEXT REFERENCES skill_definitions(id),

    -- Visuals
    visual_effect_on_character TEXT,
    screen_effect TEXT,
    audio_effect TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER CONDITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS character_conditions (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    condition_id TEXT NOT NULL REFERENCES condition_definitions(id),
    applied_at TEXT DEFAULT (datetime('now')),

    -- State
    current_stacks INTEGER DEFAULT 1,
    duration_remaining_seconds REAL,
    is_paused INTEGER DEFAULT 0, -- BOOLEAN

    -- Source
    source_type TEXT,
    source_id TEXT,
    source_name TEXT,

    -- Tracking
    times_ticked INTEGER DEFAULT 0,
    total_damage_dealt INTEGER DEFAULT 0,
    total_healing_done INTEGER DEFAULT 0,
    times_refreshed INTEGER DEFAULT 0
);

-- ============================================
-- ADDICTION TYPES
-- ============================================

CREATE TABLE IF NOT EXISTS addiction_types (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    substance_id TEXT REFERENCES item_definitions(id),

    -- Progression
    stages TEXT, -- JSON array of stage definitions
    tolerance_rate REAL DEFAULT 0.1,
    dependence_rate REAL DEFAULT 0.1,
    decay_rate_per_day REAL DEFAULT 0.05,

    -- Withdrawal
    withdrawal_onset_hours INTEGER DEFAULT 12,
    withdrawal_peak_hours INTEGER DEFAULT 48,
    withdrawal_duration_hours INTEGER DEFAULT 72,
    withdrawal_effects TEXT, -- JSON
    withdrawal_lethality REAL DEFAULT 0.01,

    -- Treatment
    treatment_methods TEXT, -- JSON
    treatment_cost INTEGER DEFAULT 1000,
    treatment_duration_days INTEGER DEFAULT 7,
    relapse_risk REAL DEFAULT 0.2,

    -- Cravings
    craving_triggers TEXT, -- JSON
    craving_strength_base INTEGER DEFAULT 50,
    craving_response_options TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER ADDICTIONS
-- ============================================

CREATE TABLE IF NOT EXISTS character_addictions (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    addiction_type_id TEXT NOT NULL REFERENCES addiction_types(id),
    started_at TEXT DEFAULT (datetime('now')),

    -- State
    current_stage INTEGER DEFAULT 1,
    tolerance_level REAL DEFAULT 0,
    dependence_level REAL DEFAULT 0,
    last_use TEXT,
    times_used_total INTEGER DEFAULT 0,

    -- Withdrawal
    in_withdrawal INTEGER DEFAULT 0, -- BOOLEAN
    withdrawal_stage INTEGER DEFAULT 0,
    withdrawal_started TEXT,

    -- Treatment
    in_treatment INTEGER DEFAULT 0, -- BOOLEAN
    treatment_progress REAL DEFAULT 0,
    treatment_start TEXT,
    treatment_method TEXT,

    -- History
    recovery_attempts INTEGER DEFAULT 0,
    relapses INTEGER DEFAULT 0,
    clean_streaks TEXT, -- JSON
    longest_clean_streak_hours INTEGER DEFAULT 0,

    -- Cravings
    current_craving_strength INTEGER DEFAULT 0,
    last_craving TEXT,
    cravings_resisted INTEGER DEFAULT 0,
    cravings_succumbed INTEGER DEFAULT 0,

    UNIQUE(character_id, addiction_type_id)
);

-- ============================================
-- CYBERPSYCHOSIS EPISODES
-- ============================================

CREATE TABLE IF NOT EXISTS cyberpsychosis_episodes (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    occurred_at TEXT DEFAULT (datetime('now')),

    -- Trigger
    trigger_type TEXT,
    trigger_source_id TEXT,
    humanity_at_trigger INTEGER,

    -- Episode
    severity INTEGER DEFAULT 1,
    duration_minutes INTEGER DEFAULT 5,
    episode_type TEXT,

    -- Effects
    actions_during TEXT, -- JSON
    npcs_harmed TEXT, -- JSON
    property_destroyed TEXT, -- JSON
    memories_lost TEXT, -- JSON

    -- Resolution
    resolution_method TEXT,
    resolved_by_npc_id TEXT REFERENCES npc_definitions(id),
    humanity_after INTEGER,
    permanent_effects TEXT, -- JSON

    -- Consequences
    legal_consequences TEXT, -- JSON
    reputation_impacts TEXT, -- JSON
    relationship_impacts TEXT, -- JSON
    narrative_flags_set TEXT -- JSON
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_combat_arenas_loc ON combat_arenas(location_id);
CREATE INDEX IF NOT EXISTS idx_combat_encounters_loc ON combat_encounters(location_id);
CREATE INDEX IF NOT EXISTS idx_combat_instances_char ON combat_instances(character_id);
CREATE INDEX IF NOT EXISTS idx_combat_instances_status ON combat_instances(status);
CREATE INDEX IF NOT EXISTS idx_condition_defs_type ON condition_definitions(condition_type);
CREATE INDEX IF NOT EXISTS idx_char_conditions_char ON character_conditions(character_id);
CREATE INDEX IF NOT EXISTS idx_char_addictions_char ON character_addictions(character_id);
CREATE INDEX IF NOT EXISTS idx_cyberpsychosis_char ON cyberpsychosis_episodes(character_id);

-- ############################################################
-- NARRATIVE
-- ############################################################

-- ============================================
-- STORY ARCS
-- ============================================

CREATE TABLE IF NOT EXISTS story_arcs (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Type
    arc_type TEXT,
    is_main_story INTEGER DEFAULT 0, -- BOOLEAN
    is_repeatable INTEGER DEFAULT 0, -- BOOLEAN

    -- Structure
    chapters TEXT, -- JSON
    parallel_arcs TEXT, -- JSON
    prerequisite_arcs TEXT, -- JSON
    mutually_exclusive_arcs TEXT, -- JSON

    -- Characters
    protagonist_npcs TEXT, -- JSON
    antagonist_npcs TEXT, -- JSON
    supporting_npcs TEXT, -- JSON

    -- Themes
    themes TEXT, -- JSON
    tone TEXT,
    moral_questions TEXT, -- JSON

    -- Endings
    possible_endings TEXT, -- JSON
    default_ending_id TEXT,

    -- Meta
    estimated_playtime_hours REAL DEFAULT 1.0,
    difficulty_rating INTEGER DEFAULT 5,
    player_agency_level INTEGER DEFAULT 5,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- STORY CHAPTERS
-- ============================================

CREATE TABLE IF NOT EXISTS story_chapters (
    id TEXT PRIMARY KEY,
    arc_id TEXT NOT NULL REFERENCES story_arcs(id),
    sequence_order INTEGER DEFAULT 0,
    name TEXT NOT NULL,
    description TEXT,

    -- Structure
    missions TEXT, -- JSON
    parallel_missions TEXT, -- JSON
    optional_missions TEXT, -- JSON

    -- Triggers
    unlock_conditions TEXT, -- JSON
    auto_start INTEGER DEFAULT 0, -- BOOLEAN
    start_event_id TEXT,

    -- Completion
    completion_conditions TEXT, -- JSON
    completion_event_id TEXT,
    rewards TEXT, -- JSON

    -- Variations
    branch_points TEXT, -- JSON
    variations TEXT, -- JSON

    -- Pacing
    estimated_time_minutes INTEGER DEFAULT 60,
    has_point_of_no_return INTEGER DEFAULT 0, -- BOOLEAN
    point_of_no_return_warning TEXT,

    -- Narrative
    chapter_summary_text TEXT,
    recap_dialogue_id TEXT,
    end_chapter_cutscene_id TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- NARRATIVE EVENTS
-- ============================================

CREATE TABLE IF NOT EXISTS narrative_events (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Type
    event_type TEXT,
    priority INTEGER DEFAULT 5,
    is_skippable INTEGER DEFAULT 1, -- BOOLEAN
    is_repeatable INTEGER DEFAULT 0, -- BOOLEAN

    -- Triggers
    trigger_type TEXT,
    trigger_conditions TEXT, -- JSON
    trigger_location_id TEXT REFERENCES locations(id),
    trigger_time TEXT, -- JSON

    -- Content
    dialogue_tree_id TEXT,
    cutscene_id TEXT,
    animation_sequence TEXT, -- JSON
    ambient_event INTEGER DEFAULT 0, -- BOOLEAN

    -- Participants
    required_npcs TEXT, -- JSON
    optional_npcs TEXT, -- JSON
    spawns_npcs TEXT, -- JSON

    -- Consequences
    state_changes TEXT, -- JSON
    flag_sets TEXT, -- JSON
    unlocks_content TEXT, -- JSON
    reputation_changes TEXT, -- JSON
    item_grants TEXT, -- JSON
    relationship_changes TEXT, -- JSON

    -- Branching
    choices TEXT, -- JSON
    default_choice TEXT,
    timeout_choice TEXT,
    timeout_seconds INTEGER,

    -- Audio/Visual
    background_music_id TEXT,
    ambient_audio_id TEXT,
    weather_override TEXT,
    time_override TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- STORY FLAGS
-- ============================================

CREATE TABLE IF NOT EXISTS story_flags (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    category TEXT,

    -- Type
    flag_type TEXT,
    default_value TEXT,

    -- Scope
    is_global INTEGER DEFAULT 0, -- BOOLEAN
    arc_specific_id TEXT REFERENCES story_arcs(id),
    mission_specific_id TEXT REFERENCES mission_definitions(id),

    -- Persistence
    persists_after_arc INTEGER DEFAULT 1, -- BOOLEAN
    resets_on_new_game INTEGER DEFAULT 1, -- BOOLEAN

    -- Effects
    triggers_events TEXT, -- JSON
    unlocks_dialogue TEXT, -- JSON
    unlocks_missions TEXT, -- JSON
    affects_ending INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER STORY STATE
-- ============================================

CREATE TABLE IF NOT EXISTS character_story_state (
    id TEXT PRIMARY KEY,
    character_id TEXT UNIQUE NOT NULL REFERENCES characters(id) ON DELETE CASCADE,

    -- Arc Progress
    current_main_arc_id TEXT REFERENCES story_arcs(id),
    current_main_chapter_id TEXT REFERENCES story_chapters(id),
    completed_arcs TEXT, -- JSON
    active_arcs TEXT, -- JSON
    failed_arcs TEXT, -- JSON

    -- Flags
    story_flags TEXT, -- JSON
    permanent_flags TEXT, -- JSON

    -- Choices
    major_choices_made TEXT, -- JSON
    pending_consequences TEXT, -- JSON

    -- Endings
    endings_seen TEXT, -- JSON
    current_ending_track TEXT,
    ending_points TEXT, -- JSON

    -- Meta
    story_completion_percent REAL DEFAULT 0,
    total_story_choices INTEGER DEFAULT 0,
    time_in_story_content_hours REAL DEFAULT 0,
    cutscenes_watched TEXT, -- JSON
    cutscenes_skipped TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- DIALOGUE TREES
-- ============================================

CREATE TABLE IF NOT EXISTS dialogue_trees (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Context
    npc_id TEXT REFERENCES npc_definitions(id),
    location_id TEXT REFERENCES locations(id),
    mission_id TEXT REFERENCES mission_definitions(id),
    arc_id TEXT REFERENCES story_arcs(id),

    -- Structure
    root_node_id TEXT,
    greeting_node_id TEXT,
    farewell_node_id TEXT,

    -- Conditions
    availability_conditions TEXT, -- JSON
    one_time_only INTEGER DEFAULT 0, -- BOOLEAN
    cooldown_hours INTEGER DEFAULT 0,

    -- State
    tracks_completion INTEGER DEFAULT 0, -- BOOLEAN
    marks_npc_exhausted INTEGER DEFAULT 0, -- BOOLEAN

    -- Audio
    ambient_audio_id TEXT,
    music_id TEXT,

    -- Meta
    estimated_duration_minutes INTEGER DEFAULT 5,
    has_skill_checks INTEGER DEFAULT 0, -- BOOLEAN
    has_reputation_gates INTEGER DEFAULT 0, -- BOOLEAN
    has_romance_content INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- DIALOGUE NODES
-- ============================================

CREATE TABLE IF NOT EXISTS dialogue_nodes (
    id TEXT PRIMARY KEY,
    tree_id TEXT NOT NULL REFERENCES dialogue_trees(id),
    node_type TEXT,

    -- Content
    speaker_type TEXT,
    speaker_npc_id TEXT REFERENCES npc_definitions(id),
    speaker_name_override TEXT,
    text TEXT,
    text_variations TEXT, -- JSON

    -- Audio
    voice_clip_id TEXT,
    voice_emotion TEXT,

    -- Display
    portrait_expression TEXT,
    animation_id TEXT,
    camera_angle TEXT,

    -- Flow
    next_node_id TEXT REFERENCES dialogue_nodes(id),
    responses TEXT, -- JSON
    auto_advance INTEGER DEFAULT 0, -- BOOLEAN
    advance_delay_seconds REAL DEFAULT 0,

    -- Conditions
    display_conditions TEXT, -- JSON
    skip_conditions TEXT, -- JSON

    -- Effects
    on_display_effects TEXT, -- JSON
    flag_changes TEXT, -- JSON
    relationship_changes TEXT, -- JSON

    -- Meta
    is_hub INTEGER DEFAULT 0, -- BOOLEAN
    is_exit INTEGER DEFAULT 0, -- BOOLEAN
    debug_notes TEXT,
    localization_key TEXT,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- DIALOGUE RESPONSES
-- ============================================

CREATE TABLE IF NOT EXISTS dialogue_responses (
    id TEXT PRIMARY KEY,
    node_id TEXT NOT NULL REFERENCES dialogue_nodes(id),
    display_order INTEGER DEFAULT 0,

    -- Content
    text TEXT NOT NULL,
    text_short TEXT,
    text_tooltip TEXT,

    -- Style
    tone TEXT REFERENCES enum_dialogue_tone(value),
    is_aggressive INTEGER DEFAULT 0, -- BOOLEAN
    is_flirtatious INTEGER DEFAULT 0, -- BOOLEAN
    is_humorous INTEGER DEFAULT 0, -- BOOLEAN
    is_honest INTEGER DEFAULT 1, -- BOOLEAN

    -- Conditions
    display_conditions TEXT, -- JSON
    greyed_conditions TEXT, -- JSON
    locked_reason_text TEXT,

    -- Requirements
    required_skill_id TEXT REFERENCES skill_definitions(id),
    required_skill_level INTEGER DEFAULT 0,
    required_attribute_id TEXT REFERENCES attribute_definitions(id),
    required_attribute_level INTEGER DEFAULT 0,
    required_item_id TEXT REFERENCES item_definitions(id),
    required_credits INTEGER DEFAULT 0,
    required_reputation TEXT, -- JSON
    required_flags TEXT, -- JSON

    -- Skill Check
    is_skill_check INTEGER DEFAULT 0, -- BOOLEAN
    skill_check_skill_id TEXT REFERENCES skill_definitions(id),
    skill_check_difficulty INTEGER DEFAULT 10,
    skill_check_hidden INTEGER DEFAULT 0, -- BOOLEAN
    success_node_id TEXT REFERENCES dialogue_nodes(id),
    failure_node_id TEXT REFERENCES dialogue_nodes(id),

    -- Destination
    leads_to_node_id TEXT REFERENCES dialogue_nodes(id),
    ends_conversation INTEGER DEFAULT 0, -- BOOLEAN
    starts_combat INTEGER DEFAULT 0, -- BOOLEAN
    triggers_event_id TEXT REFERENCES narrative_events(id),

    -- Effects
    relationship_change INTEGER DEFAULT 0,
    reputation_changes TEXT, -- JSON
    flag_changes TEXT, -- JSON
    grants_items TEXT, -- JSON
    removes_items TEXT, -- JSON
    grants_xp INTEGER DEFAULT 0,
    grants_credits INTEGER DEFAULT 0,

    -- Special
    is_lie INTEGER DEFAULT 0, -- BOOLEAN
    lie_consequences TEXT, -- JSON
    is_bribe INTEGER DEFAULT 0, -- BOOLEAN
    bribe_amount INTEGER DEFAULT 0,
    is_intimidation INTEGER DEFAULT 0, -- BOOLEAN
    is_seduction INTEGER DEFAULT 0, -- BOOLEAN
    has_voice_line INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- QUEST DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS quest_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    summary TEXT,

    -- Classification
    quest_type TEXT REFERENCES enum_quest_type(value),
    quest_category TEXT,
    priority INTEGER DEFAULT 5,
    difficulty_rating INTEGER DEFAULT 5,

    -- Source
    quest_giver_npc_id TEXT REFERENCES npc_definitions(id),
    quest_giver_location_id TEXT REFERENCES locations(id),
    discovery_method TEXT,
    auto_accept INTEGER DEFAULT 0, -- BOOLEAN

    -- Requirements
    required_tier INTEGER DEFAULT 1,
    required_quests TEXT, -- JSON
    required_reputation TEXT, -- JSON
    required_story_flags TEXT, -- JSON

    -- Structure
    objectives TEXT, -- JSON
    is_linear INTEGER DEFAULT 1, -- BOOLEAN
    has_time_limit INTEGER DEFAULT 0, -- BOOLEAN
    time_limit_hours REAL,
    fail_on_timeout INTEGER DEFAULT 0, -- BOOLEAN

    -- Stages
    stages TEXT, -- JSON
    current_stage_description INTEGER DEFAULT 1, -- BOOLEAN

    -- Rewards
    xp_reward INTEGER DEFAULT 0,
    credit_reward INTEGER DEFAULT 0,
    item_rewards TEXT, -- JSON
    reputation_rewards TEXT, -- JSON
    unlocks_quests TEXT, -- JSON

    -- Failure
    can_fail INTEGER DEFAULT 1, -- BOOLEAN
    failure_conditions TEXT, -- JSON
    failure_consequences TEXT, -- JSON
    restartable_after_failure INTEGER DEFAULT 0, -- BOOLEAN

    -- Narrative
    arc_id TEXT REFERENCES story_arcs(id),
    start_dialogue_id TEXT REFERENCES dialogue_trees(id),
    end_dialogue_id TEXT REFERENCES dialogue_trees(id),
    affects_ending INTEGER DEFAULT 0, -- BOOLEAN

    -- Meta
    is_hidden INTEGER DEFAULT 0, -- BOOLEAN
    is_secret INTEGER DEFAULT 0, -- BOOLEAN
    repeatable INTEGER DEFAULT 0, -- BOOLEAN
    cooldown_hours INTEGER DEFAULT 0,
    display_in_tracker INTEGER DEFAULT 1, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- QUEST OBJECTIVES
-- ============================================

CREATE TABLE IF NOT EXISTS quest_objectives (
    id TEXT PRIMARY KEY,
    quest_definition_id TEXT NOT NULL REFERENCES quest_definitions(id),
    sequence_order INTEGER DEFAULT 0,

    -- Content
    title TEXT NOT NULL,
    description TEXT,
    hint_text TEXT,
    completion_text TEXT,

    -- Type
    objective_type TEXT,
    is_optional INTEGER DEFAULT 0, -- BOOLEAN
    is_hidden INTEGER DEFAULT 0, -- BOOLEAN
    is_bonus INTEGER DEFAULT 0, -- BOOLEAN

    -- Target
    target_location_id TEXT REFERENCES locations(id),
    target_npc_id TEXT REFERENCES npc_definitions(id),
    target_item_id TEXT REFERENCES item_definitions(id),
    target_quantity INTEGER DEFAULT 1,
    target_coordinates TEXT, -- JSON

    -- Conditions
    completion_conditions TEXT, -- JSON
    failure_conditions TEXT, -- JSON
    time_limit_seconds INTEGER,

    -- Rewards
    completion_xp INTEGER DEFAULT 0,
    completion_creds INTEGER DEFAULT 0,
    completion_items TEXT, -- JSON

    -- Flow
    leads_to_objectives TEXT, -- JSON
    mutually_exclusive_with TEXT, -- JSON
    unlocks_dialogue_id TEXT REFERENCES dialogue_trees(id),

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER QUESTS
-- ============================================

CREATE TABLE IF NOT EXISTS character_quests (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    quest_definition_id TEXT NOT NULL REFERENCES quest_definitions(id),
    accepted_at TEXT DEFAULT (datetime('now')),

    -- State
    status TEXT DEFAULT 'ACCEPTED' REFERENCES enum_quest_status(value),
    current_stage INTEGER DEFAULT 0,
    current_objectives TEXT, -- JSON
    is_tracked INTEGER DEFAULT 1, -- BOOLEAN

    -- Progress
    objectives_completed TEXT, -- JSON
    objectives_failed TEXT, -- JSON
    optional_objectives_completed TEXT, -- JSON
    choices_made TEXT, -- JSON

    -- Timing
    deadline TEXT,
    time_spent_seconds INTEGER DEFAULT 0,

    -- Instance
    seed INTEGER,
    instance_variables TEXT, -- JSON
    spawned_npcs TEXT, -- JSON

    -- Completion
    completed_at TEXT,
    completion_type TEXT,
    rewards_claimed INTEGER DEFAULT 0, -- BOOLEAN
    rewards_received TEXT, -- JSON

    -- Meta
    times_completed INTEGER DEFAULT 0,
    best_time_seconds INTEGER,
    notes TEXT
);

-- ============================================
-- ACHIEVEMENT DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS achievement_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    hidden_description TEXT,

    -- Classification
    achievement_type TEXT,
    category TEXT,
    difficulty INTEGER DEFAULT 1,
    rarity TEXT,
    points INTEGER DEFAULT 10,

    -- Requirements
    unlock_conditions TEXT, -- JSON
    counter_target INTEGER DEFAULT 1,
    counter_type TEXT,
    is_hidden INTEGER DEFAULT 0, -- BOOLEAN
    is_secret INTEGER DEFAULT 0, -- BOOLEAN

    -- Rewards
    xp_reward INTEGER DEFAULT 0,
    credit_reward INTEGER DEFAULT 0,
    item_reward_id TEXT REFERENCES item_definitions(id),
    title_reward TEXT,
    cosmetic_reward TEXT, -- JSON

    -- Series
    series_id TEXT,
    series_order INTEGER DEFAULT 0,
    prerequisite_achievement_id TEXT REFERENCES achievement_definitions(id),

    -- Display
    icon_asset TEXT,
    icon_locked_asset TEXT,
    banner_asset TEXT,

    -- Meta
    is_missable INTEGER DEFAULT 0, -- BOOLEAN
    is_one_per_playthrough INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHARACTER ACHIEVEMENTS
-- ============================================

CREATE TABLE IF NOT EXISTS character_achievements (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL REFERENCES achievement_definitions(id),

    -- Status
    status TEXT DEFAULT 'LOCKED',
    unlocked_at TEXT,

    -- Progress
    current_counter INTEGER DEFAULT 0,
    target_counter INTEGER,
    percent_complete REAL DEFAULT 0,

    -- Tracking
    first_progress_at TEXT,
    last_progress_at TEXT,

    -- Rewards
    rewards_claimed INTEGER DEFAULT 0, -- BOOLEAN
    rewards_claimed_at TEXT,

    -- Meta
    difficulty_at_unlock TEXT,
    playtime_at_unlock_hours REAL,
    is_new INTEGER DEFAULT 0, -- BOOLEAN

    UNIQUE(character_id, achievement_id)
);

-- ============================================
-- MILESTONE DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS milestone_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Type
    milestone_type TEXT,
    category TEXT,
    display_order INTEGER DEFAULT 0,

    -- Tracking
    tracked_stat TEXT,
    thresholds TEXT, -- JSON array of {value, name, reward}
    display_format TEXT,

    -- Rewards
    rewards_per_threshold TEXT, -- JSON

    -- Display
    icon_asset TEXT,
    show_on_profile INTEGER DEFAULT 1, -- BOOLEAN
    leaderboard_eligible INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_story_chapters_arc ON story_chapters(arc_id);
CREATE INDEX IF NOT EXISTS idx_narrative_events_loc ON narrative_events(trigger_location_id);
CREATE INDEX IF NOT EXISTS idx_char_story_state_char ON character_story_state(character_id);
CREATE INDEX IF NOT EXISTS idx_dialogue_trees_npc ON dialogue_trees(npc_id);
CREATE INDEX IF NOT EXISTS idx_dialogue_nodes_tree ON dialogue_nodes(tree_id);
CREATE INDEX IF NOT EXISTS idx_dialogue_responses_node ON dialogue_responses(node_id);
CREATE INDEX IF NOT EXISTS idx_quest_defs_type ON quest_definitions(quest_type);
CREATE INDEX IF NOT EXISTS idx_quest_objs_quest ON quest_objectives(quest_definition_id);
CREATE INDEX IF NOT EXISTS idx_char_quests_char ON character_quests(character_id);
CREATE INDEX IF NOT EXISTS idx_char_quests_status ON character_quests(status);
CREATE INDEX IF NOT EXISTS idx_achievement_defs_category ON achievement_definitions(category);
CREATE INDEX IF NOT EXISTS idx_char_achievements_char ON character_achievements(character_id);

-- ############################################################
-- PERSISTENCE AND SOCIAL
-- ############################################################

-- ============================================
-- SAVE GAMES
-- ============================================

CREATE TABLE IF NOT EXISTS save_games (
    id TEXT PRIMARY KEY,
    player_id TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),

    -- Identity
    save_name TEXT,
    save_type TEXT REFERENCES enum_save_type(value),
    save_slot INTEGER,
    is_auto_save INTEGER DEFAULT 0, -- BOOLEAN
    is_quicksave INTEGER DEFAULT 0, -- BOOLEAN

    -- Character
    character_id TEXT REFERENCES characters(id),
    character_name TEXT,
    character_tier INTEGER,
    character_track TEXT,

    -- Progress
    playtime_seconds INTEGER DEFAULT 0,
    story_progress_percent REAL DEFAULT 0,
    main_arc_name TEXT,
    main_mission_name TEXT,

    -- Location
    current_location_id TEXT REFERENCES locations(id),
    current_location_name TEXT,
    current_coordinates TEXT, -- JSON

    -- Thumbnail
    screenshot_asset TEXT,
    thumbnail_asset TEXT,

    -- Version
    game_version TEXT,
    save_version INTEGER DEFAULT 1,
    compatible_versions TEXT, -- JSON

    -- State
    is_valid INTEGER DEFAULT 1, -- BOOLEAN
    is_corrupted INTEGER DEFAULT 0, -- BOOLEAN
    is_ironman INTEGER DEFAULT 0, -- BOOLEAN
    difficulty TEXT REFERENCES enum_difficulty_level(value),

    -- Metadata
    total_missions_completed INTEGER DEFAULT 0,
    total_credits_earned INTEGER DEFAULT 0,
    total_distance_km REAL DEFAULT 0,
    enemies_defeated INTEGER DEFAULT 0,
    deaths INTEGER DEFAULT 0,

    -- Cloud
    cloud_synced INTEGER DEFAULT 0, -- BOOLEAN
    cloud_sync_at TEXT,
    cloud_id TEXT,

    -- Integrity
    data_checksum TEXT,
    tamper_detected INTEGER DEFAULT 0 -- BOOLEAN
);

-- ============================================
-- SAVE DATA CHUNKS
-- ============================================

CREATE TABLE IF NOT EXISTS save_data_chunks (
    id TEXT PRIMARY KEY,
    save_id TEXT NOT NULL REFERENCES save_games(id) ON DELETE CASCADE,
    chunk_type TEXT NOT NULL,

    -- Data
    data TEXT, -- JSON compressed state
    data_version INTEGER DEFAULT 1,
    compressed INTEGER DEFAULT 0, -- BOOLEAN
    compressed_size_bytes INTEGER,
    uncompressed_size_bytes INTEGER,

    -- Integrity
    checksum TEXT,
    is_valid INTEGER DEFAULT 1, -- BOOLEAN

    -- Dependencies
    depends_on_chunks TEXT, -- JSON
    load_priority INTEGER DEFAULT 0,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- CHECKPOINTS
-- ============================================

CREATE TABLE IF NOT EXISTS checkpoints (
    id TEXT PRIMARY KEY,
    save_id TEXT NOT NULL REFERENCES save_games(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now')),

    -- Context
    checkpoint_type TEXT,
    trigger_source TEXT,
    description TEXT,

    -- Location
    location_id TEXT REFERENCES locations(id),
    coordinates TEXT, -- JSON

    -- State
    critical_state TEXT, -- JSON

    -- Limits
    expires_at TEXT,
    is_persistent INTEGER DEFAULT 0, -- BOOLEAN

    -- Meta
    replay_possible INTEGER DEFAULT 1, -- BOOLEAN
    restore_count INTEGER DEFAULT 0
);

-- ============================================
-- PLAYER PROFILES (Meta-Game)
-- ============================================

CREATE TABLE IF NOT EXISTS player_profiles (
    id TEXT PRIMARY KEY,
    external_id TEXT UNIQUE,
    created_at TEXT DEFAULT (datetime('now')),
    last_seen TEXT,

    -- Identity
    display_name TEXT,
    display_name_history TEXT, -- JSON
    avatar_asset TEXT,
    bio TEXT,

    -- Privacy
    privacy_level TEXT DEFAULT 'PUBLIC' REFERENCES enum_privacy_level(value),
    show_online_status INTEGER DEFAULT 1, -- BOOLEAN
    allow_friend_requests INTEGER DEFAULT 1, -- BOOLEAN

    -- Stats
    total_playtime_hours REAL DEFAULT 0,
    achievement_points INTEGER DEFAULT 0,
    achievement_count INTEGER DEFAULT 0,
    characters_created INTEGER DEFAULT 0,
    highest_tier_reached INTEGER DEFAULT 1,

    -- Social
    friend_count INTEGER DEFAULT 0,
    crew_id TEXT,
    crew_rank TEXT,

    -- Moderation
    is_banned INTEGER DEFAULT 0, -- BOOLEAN
    ban_expires_at TEXT,
    warnings TEXT, -- JSON
    reputation_score INTEGER DEFAULT 100
);

-- ============================================
-- PLAYER SETTINGS
-- ============================================

CREATE TABLE IF NOT EXISTS player_settings (
    id TEXT PRIMARY KEY,
    player_id TEXT UNIQUE NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,

    -- Display
    resolution TEXT,
    fullscreen_mode TEXT,
    vsync INTEGER DEFAULT 1, -- BOOLEAN
    frame_rate_limit INTEGER DEFAULT 60,
    brightness REAL DEFAULT 1.0,
    gamma REAL DEFAULT 1.0,

    -- Graphics
    quality_preset TEXT,
    texture_quality INTEGER DEFAULT 3,
    shadow_quality INTEGER DEFAULT 3,
    effects_quality INTEGER DEFAULT 3,
    draw_distance INTEGER DEFAULT 3,
    antialiasing TEXT,

    -- Audio
    master_volume REAL DEFAULT 1.0,
    music_volume REAL DEFAULT 0.8,
    sfx_volume REAL DEFAULT 1.0,
    voice_volume REAL DEFAULT 1.0,
    ambient_volume REAL DEFAULT 0.7,

    -- Controls
    mouse_sensitivity REAL DEFAULT 1.0,
    invert_y INTEGER DEFAULT 0, -- BOOLEAN
    controller_vibration INTEGER DEFAULT 1, -- BOOLEAN
    key_bindings TEXT, -- JSON
    controller_bindings TEXT, -- JSON

    -- Gameplay
    auto_save_frequency INTEGER DEFAULT 5,
    difficulty_default TEXT REFERENCES enum_difficulty_level(value),
    tutorial_enabled INTEGER DEFAULT 1, -- BOOLEAN
    hints_enabled INTEGER DEFAULT 1, -- BOOLEAN
    subtitles_enabled INTEGER DEFAULT 1, -- BOOLEAN
    subtitle_size INTEGER DEFAULT 2,

    -- Accessibility
    colorblind_mode TEXT,
    screen_shake REAL DEFAULT 1.0,
    motion_blur INTEGER DEFAULT 1, -- BOOLEAN
    flash_reduction INTEGER DEFAULT 0, -- BOOLEAN
    text_to_speech INTEGER DEFAULT 0, -- BOOLEAN

    -- Language
    language_ui TEXT DEFAULT 'en',
    language_audio TEXT DEFAULT 'en',
    language_subtitles TEXT DEFAULT 'en',

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- FRIENDSHIPS
-- ============================================

CREATE TABLE IF NOT EXISTS friendships (
    id TEXT PRIMARY KEY,
    player_id TEXT NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
    friend_id TEXT NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now')),

    -- Status
    status TEXT DEFAULT 'PENDING_SENT',
    initiated_by TEXT REFERENCES player_profiles(id),

    -- Categorization
    nickname TEXT,
    group_name TEXT,
    favorite INTEGER DEFAULT 0, -- BOOLEAN

    -- Interaction
    last_interaction TEXT,
    interaction_count INTEGER DEFAULT 0,
    times_played_together INTEGER DEFAULT 0,

    -- Permissions
    can_join_session INTEGER DEFAULT 1, -- BOOLEAN
    can_see_location INTEGER DEFAULT 1, -- BOOLEAN
    can_send_items INTEGER DEFAULT 1, -- BOOLEAN
    notification_level TEXT DEFAULT 'ALL',

    UNIQUE(player_id, friend_id)
);

-- ============================================
-- CREWS (Guilds)
-- ============================================

CREATE TABLE IF NOT EXISTS crews (
    id TEXT PRIMARY KEY,
    created_at TEXT DEFAULT (datetime('now')),

    -- Identity
    name TEXT UNIQUE NOT NULL,
    tag TEXT UNIQUE,
    description TEXT,
    motto TEXT,
    emblem_asset TEXT,
    colors TEXT, -- JSON {primary, secondary}

    -- Leadership
    founder_id TEXT REFERENCES player_profiles(id),
    leader_id TEXT REFERENCES player_profiles(id),
    officers TEXT, -- JSON

    -- Membership
    member_count INTEGER DEFAULT 1,
    max_members INTEGER DEFAULT 50,
    recruitment_status TEXT DEFAULT 'OPEN',
    requirements TEXT, -- JSON
    application_questions TEXT, -- JSON

    -- Stats
    total_deliveries INTEGER DEFAULT 0,
    total_credits_earned INTEGER DEFAULT 0,
    average_tier REAL DEFAULT 1.0,
    competition_wins INTEGER DEFAULT 0,
    crew_rating INTEGER DEFAULT 0,

    -- Resources
    crew_bank_balance INTEGER DEFAULT 0,
    shared_inventory TEXT, -- JSON

    -- Settings
    privacy TEXT DEFAULT 'PUBLIC' REFERENCES enum_privacy_level(value),
    member_permissions TEXT, -- JSON
    rank_definitions TEXT, -- JSON
    is_active INTEGER DEFAULT 1 -- BOOLEAN
);

-- ============================================
-- CREW MEMBERSHIPS
-- ============================================

CREATE TABLE IF NOT EXISTS crew_memberships (
    id TEXT PRIMARY KEY,
    crew_id TEXT NOT NULL REFERENCES crews(id) ON DELETE CASCADE,
    player_id TEXT NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
    joined_at TEXT DEFAULT (datetime('now')),

    -- Rank
    rank TEXT DEFAULT 'MEMBER',
    rank_order INTEGER DEFAULT 0,
    custom_title TEXT,

    -- Permissions
    can_invite INTEGER DEFAULT 0, -- BOOLEAN
    can_kick INTEGER DEFAULT 0, -- BOOLEAN
    can_promote INTEGER DEFAULT 0, -- BOOLEAN
    can_edit_settings INTEGER DEFAULT 0, -- BOOLEAN
    can_access_bank INTEGER DEFAULT 0, -- BOOLEAN
    bank_withdraw_limit INTEGER DEFAULT 0,

    -- Contribution
    deliveries_for_crew INTEGER DEFAULT 0,
    credits_contributed INTEGER DEFAULT 0,
    events_participated INTEGER DEFAULT 0,
    recruitment_count INTEGER DEFAULT 0,

    -- Status
    is_active INTEGER DEFAULT 1, -- BOOLEAN
    last_active TEXT,
    on_probation INTEGER DEFAULT 0, -- BOOLEAN
    notes TEXT,

    UNIQUE(crew_id, player_id)
);

-- ============================================
-- LEADERBOARD DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS leaderboard_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Type
    leaderboard_type TEXT,
    scope TEXT,
    tracked_stat TEXT NOT NULL,
    sort_direction TEXT DEFAULT 'DESC',

    -- Timing
    reset_frequency TEXT,
    current_period_start TEXT,
    current_period_end TEXT,

    -- Display
    visible INTEGER DEFAULT 1, -- BOOLEAN
    display_top_n INTEGER DEFAULT 100,
    show_player_rank INTEGER DEFAULT 1, -- BOOLEAN
    show_nearby_ranks INTEGER DEFAULT 5,

    -- Rewards
    period_end_rewards TEXT, -- JSON

    -- Integrity
    anti_cheat_rules TEXT, -- JSON
    minimum_playtime INTEGER DEFAULT 0,
    minimum_tier INTEGER DEFAULT 1,

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- LEADERBOARD ENTRIES
-- ============================================

CREATE TABLE IF NOT EXISTS leaderboard_entries (
    id TEXT PRIMARY KEY,
    leaderboard_id TEXT NOT NULL REFERENCES leaderboard_definitions(id),
    player_id TEXT NOT NULL REFERENCES player_profiles(id),
    period_id TEXT,

    -- Score
    score INTEGER DEFAULT 0,
    rank INTEGER,
    rank_change INTEGER DEFAULT 0,

    -- Details
    character_name TEXT,
    character_tier INTEGER,
    character_track TEXT,

    -- Timing
    first_entry TEXT,
    last_update TEXT,

    -- Verification
    verified INTEGER DEFAULT 0, -- BOOLEAN
    flagged_for_review INTEGER DEFAULT 0, -- BOOLEAN

    UNIQUE(leaderboard_id, player_id, period_id)
);

-- ============================================
-- MESSAGES
-- ============================================

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    created_at TEXT DEFAULT (datetime('now')),

    -- Participants
    sender_id TEXT REFERENCES player_profiles(id),
    recipient_id TEXT REFERENCES player_profiles(id),
    recipient_crew_id TEXT REFERENCES crews(id),

    -- Content
    message_type TEXT DEFAULT 'DIRECT',
    subject TEXT,
    body TEXT,
    attachments TEXT, -- JSON

    -- State
    is_read INTEGER DEFAULT 0, -- BOOLEAN
    read_at TEXT,
    is_deleted_sender INTEGER DEFAULT 0, -- BOOLEAN
    is_deleted_recipient INTEGER DEFAULT 0, -- BOOLEAN

    -- Threading
    thread_id TEXT,
    reply_to_id TEXT REFERENCES messages(id),

    -- Moderation
    is_reported INTEGER DEFAULT 0, -- BOOLEAN
    is_moderated INTEGER DEFAULT 0, -- BOOLEAN
    moderation_action TEXT
);

-- ============================================
-- NOTIFICATIONS
-- ============================================

CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    player_id TEXT NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now')),

    -- Content
    notification_type TEXT,
    title TEXT,
    body TEXT,
    icon TEXT,
    action_url TEXT,
    action_data TEXT, -- JSON

    -- State
    is_read INTEGER DEFAULT 0, -- BOOLEAN
    read_at TEXT,
    is_dismissed INTEGER DEFAULT 0, -- BOOLEAN

    -- Priority
    priority INTEGER DEFAULT 3,
    expires_at TEXT,

    -- Delivery
    push_sent INTEGER DEFAULT 0, -- BOOLEAN
    email_sent INTEGER DEFAULT 0, -- BOOLEAN
    in_game_shown INTEGER DEFAULT 0 -- BOOLEAN
);

-- ============================================
-- ANALYTICS EVENTS
-- ============================================

CREATE TABLE IF NOT EXISTS analytics_events (
    id TEXT PRIMARY KEY,
    session_id TEXT,
    player_id TEXT,
    character_id TEXT REFERENCES characters(id),
    occurred_at TEXT DEFAULT (datetime('now')),

    -- Event
    event_type TEXT,
    event_category TEXT,
    event_name TEXT,
    event_data TEXT, -- JSON

    -- Context
    location_id TEXT REFERENCES locations(id),
    mission_id TEXT REFERENCES mission_definitions(id),
    coordinates TEXT, -- JSON

    -- Session
    session_time_seconds INTEGER,
    playtime_total_seconds INTEGER,

    -- Meta
    client_version TEXT,
    platform TEXT,
    is_debug INTEGER DEFAULT 0 -- BOOLEAN
);

-- ============================================
-- PLAY SESSIONS
-- ============================================

CREATE TABLE IF NOT EXISTS play_sessions (
    id TEXT PRIMARY KEY,
    player_id TEXT,
    character_id TEXT REFERENCES characters(id),
    started_at TEXT DEFAULT (datetime('now')),
    ended_at TEXT,

    -- Duration
    duration_seconds INTEGER DEFAULT 0,
    active_duration_seconds INTEGER DEFAULT 0,
    idle_duration_seconds INTEGER DEFAULT 0,

    -- Activity
    missions_started INTEGER DEFAULT 0,
    missions_completed INTEGER DEFAULT 0,
    deliveries_completed INTEGER DEFAULT 0,
    credits_earned INTEGER DEFAULT 0,
    credits_spent INTEGER DEFAULT 0,
    xp_earned INTEGER DEFAULT 0,
    distance_traveled_km REAL DEFAULT 0,
    enemies_defeated INTEGER DEFAULT 0,
    deaths INTEGER DEFAULT 0,

    -- Progression
    tier_at_start INTEGER,
    tier_at_end INTEGER,
    rating_at_start REAL,
    rating_at_end REAL,

    -- Technical
    average_fps REAL,
    crashes INTEGER DEFAULT 0,
    load_time_average_seconds REAL,

    -- Meta
    client_version TEXT,
    platform TEXT,
    session_quality_score INTEGER DEFAULT 100
);

-- ============================================
-- GAME CONFIGURATION
-- ============================================

CREATE TABLE IF NOT EXISTS game_config (
    id TEXT PRIMARY KEY,
    config_key TEXT UNIQUE NOT NULL,
    config_category TEXT,
    description TEXT,

    -- Value
    value_type TEXT,
    current_value TEXT,
    default_value TEXT,

    -- Constraints
    min_value TEXT,
    max_value TEXT,
    allowed_values TEXT, -- JSON

    -- Flags
    requires_restart INTEGER DEFAULT 0, -- BOOLEAN
    is_tunable INTEGER DEFAULT 1, -- BOOLEAN
    a_b_test_eligible INTEGER DEFAULT 0, -- BOOLEAN

    -- Overrides
    environment_overrides TEXT, -- JSON
    platform_overrides TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- DIFFICULTY DEFINITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS difficulty_definitions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Combat Modifiers
    damage_to_player REAL DEFAULT 1.0,
    damage_from_player REAL DEFAULT 1.0,
    enemy_health REAL DEFAULT 1.0,
    enemy_accuracy REAL DEFAULT 1.0,
    enemy_aggression REAL DEFAULT 1.0,

    -- Economy
    credit_rewards REAL DEFAULT 1.0,
    xp_rewards REAL DEFAULT 1.0,
    loot_quality REAL DEFAULT 1.0,
    prices REAL DEFAULT 1.0,

    -- Survival
    healing_effectiveness REAL DEFAULT 1.0,
    humanity_loss_rate REAL DEFAULT 1.0,
    addiction_severity REAL DEFAULT 1.0,

    -- Progression
    rating_gain REAL DEFAULT 1.0,
    rating_loss REAL DEFAULT 1.0,

    -- Special
    permadeath INTEGER DEFAULT 0, -- BOOLEAN
    ironman_mode INTEGER DEFAULT 0, -- BOOLEAN
    achievement_eligible INTEGER DEFAULT 1, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- LOCALIZED STRINGS
-- ============================================

CREATE TABLE IF NOT EXISTS localized_strings (
    id TEXT PRIMARY KEY,
    string_key TEXT UNIQUE NOT NULL,
    category TEXT,
    context TEXT,

    -- Base
    base_language TEXT DEFAULT 'en',
    base_text TEXT NOT NULL,
    base_plural_forms TEXT, -- JSON

    -- Metadata
    character_limit INTEGER,
    has_variables INTEGER DEFAULT 0, -- BOOLEAN
    variable_definitions TEXT, -- JSON

    -- Status
    is_translatable INTEGER DEFAULT 1, -- BOOLEAN
    priority INTEGER DEFAULT 5,

    -- Versioning
    version INTEGER DEFAULT 1,
    last_updated TEXT DEFAULT (datetime('now')),
    requires_retranslation INTEGER DEFAULT 0 -- BOOLEAN
);

-- ============================================
-- TRANSLATIONS
-- ============================================

CREATE TABLE IF NOT EXISTS translations (
    id TEXT PRIMARY KEY,
    string_id TEXT NOT NULL REFERENCES localized_strings(id),
    language_code TEXT NOT NULL,

    -- Content
    translated_text TEXT,
    plural_forms TEXT, -- JSON

    -- Status
    status TEXT DEFAULT 'PENDING',
    approved INTEGER DEFAULT 0, -- BOOLEAN
    approved_by TEXT,
    approved_at TEXT,

    -- Quality
    translator_notes TEXT,
    qa_notes TEXT,

    -- Audio
    has_voice INTEGER DEFAULT 0, -- BOOLEAN
    voice_asset TEXT,

    -- Versioning
    base_version INTEGER DEFAULT 1,
    translation_version INTEGER DEFAULT 1,
    last_updated TEXT DEFAULT (datetime('now')),

    UNIQUE(string_id, language_code)
);

-- ============================================
-- PROCEDURAL GENERATION
-- ============================================

CREATE TABLE IF NOT EXISTS generation_templates (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    template_type TEXT,

    -- Parameters
    parameter_ranges TEXT, -- JSON
    required_tags TEXT, -- JSON
    excluded_tags TEXT, -- JSON
    weight_modifiers TEXT, -- JSON

    -- Constraints
    tier_range TEXT, -- JSON {min, max}
    difficulty_range TEXT, -- JSON
    faction_affinity_id TEXT REFERENCES factions(id),
    region_affinity_id TEXT REFERENCES regions(id),

    -- Scaling
    scales_with_tier INTEGER DEFAULT 1, -- BOOLEAN
    scaling_formula TEXT,

    -- Variety
    variation_count INTEGER DEFAULT 1,
    combination_rules TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- LOOT TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS loot_tables (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,

    -- Source
    source_type TEXT,
    source_tier_range TEXT, -- JSON

    -- Entries
    guaranteed_items TEXT, -- JSON
    random_items TEXT, -- JSON
    currency_range TEXT, -- JSON

    -- Modifiers
    luck_affects INTEGER DEFAULT 1, -- BOOLEAN
    tier_scaling INTEGER DEFAULT 1, -- BOOLEAN
    faction_modifiers TEXT, -- JSON
    region_modifiers TEXT, -- JSON

    -- Special
    legendary_chance REAL DEFAULT 0.001,
    nothing_chance REAL DEFAULT 0.1,

    -- Nested
    nested_tables TEXT, -- JSON
    mutually_exclusive TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- WEATHER CONDITIONS
-- ============================================

CREATE TABLE IF NOT EXISTS weather_conditions (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT,

    -- Type
    weather_type TEXT,
    severity INTEGER DEFAULT 1,
    is_hazardous INTEGER DEFAULT 0, -- BOOLEAN

    -- Effects
    visibility_modifier REAL DEFAULT 1.0,
    speed_modifier REAL DEFAULT 1.0,
    handling_modifier REAL DEFAULT 1.0,
    stealth_modifier REAL DEFAULT 1.0,
    damage_per_minute INTEGER DEFAULT 0,

    -- Requirements
    special_equipment_needed TEXT, -- JSON
    vehicle_requirements TEXT, -- JSON

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- GAME TIME STATE
-- ============================================

CREATE TABLE IF NOT EXISTS game_time_state (
    id TEXT PRIMARY KEY,
    save_id TEXT REFERENCES save_games(id),

    -- Current Time
    current_timestamp TEXT,
    current_day_of_week INTEGER DEFAULT 0,
    current_hour INTEGER DEFAULT 8,
    current_minute INTEGER DEFAULT 0,

    -- Calendar
    current_day INTEGER DEFAULT 1,
    current_month INTEGER DEFAULT 1,
    current_year INTEGER DEFAULT 2087,
    days_elapsed INTEGER DEFAULT 0,

    -- Cycle
    time_of_day TEXT DEFAULT 'MORNING',
    is_rush_hour INTEGER DEFAULT 0, -- BOOLEAN
    is_night INTEGER DEFAULT 0, -- BOOLEAN

    -- Scaling
    time_scale REAL DEFAULT 1.0,
    time_paused INTEGER DEFAULT 0, -- BOOLEAN

    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_save_games_player ON save_games(player_id);
CREATE INDEX IF NOT EXISTS idx_save_games_char ON save_games(character_id);
CREATE INDEX IF NOT EXISTS idx_save_chunks_save ON save_data_chunks(save_id);
CREATE INDEX IF NOT EXISTS idx_checkpoints_save ON checkpoints(save_id);
CREATE INDEX IF NOT EXISTS idx_player_profiles_ext ON player_profiles(external_id);
CREATE INDEX IF NOT EXISTS idx_friendships_player ON friendships(player_id);
CREATE INDEX IF NOT EXISTS idx_friendships_friend ON friendships(friend_id);
CREATE INDEX IF NOT EXISTS idx_crew_memberships_crew ON crew_memberships(crew_id);
CREATE INDEX IF NOT EXISTS idx_crew_memberships_player ON crew_memberships(player_id);
CREATE INDEX IF NOT EXISTS idx_leaderboard_entries_lb ON leaderboard_entries(leaderboard_id);
CREATE INDEX IF NOT EXISTS idx_leaderboard_entries_player ON leaderboard_entries(player_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_notifications_player ON notifications(player_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_player ON analytics_events(player_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_session ON analytics_events(session_id);
CREATE INDEX IF NOT EXISTS idx_play_sessions_player ON play_sessions(player_id);
CREATE INDEX IF NOT EXISTS idx_translations_string ON translations(string_id);
CREATE INDEX IF NOT EXISTS idx_translations_lang ON translations(language_code);

-- ############################################################
-- THE ALGORITHM
-- ############################################################

-- Algorithm messages sent to characters
CREATE TABLE IF NOT EXISTS algorithm_messages (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  tone TEXT NOT NULL CHECK (tone IN ('neutral', 'approving', 'disappointed', 'urgent', 'cryptic', 'threatening')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  acknowledged INTEGER NOT NULL DEFAULT 0,
  acknowledged_at TEXT,
  response_variant TEXT CHECK (response_variant IN ('compliant', 'questioning', 'defiant', 'silent')),
  response_text TEXT,
  source TEXT NOT NULL DEFAULT 'system',
  metadata TEXT DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_algorithm_messages_character ON algorithm_messages(character_id);
CREATE INDEX IF NOT EXISTS idx_algorithm_messages_unack ON algorithm_messages(character_id, acknowledged) WHERE acknowledged = 0;

-- Character's standing with the Algorithm
CREATE TABLE IF NOT EXISTS algorithm_standing (
  character_id TEXT PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  algorithm_rep INTEGER NOT NULL DEFAULT 50,
  trust_level INTEGER NOT NULL DEFAULT 1,
  compliance_rate REAL NOT NULL DEFAULT 50.0,
  total_messages INTEGER NOT NULL DEFAULT 0,
  days_connected INTEGER NOT NULL DEFAULT 1,
  last_interaction TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Algorithm reputation changes log
CREATE TABLE IF NOT EXISTS algorithm_rep_changes (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_algorithm_rep_changes_character ON algorithm_rep_changes(character_id);

-- Algorithm directives (objectives/commands)
CREATE TABLE IF NOT EXISTS algorithm_directives (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_algorithm_directives_character ON algorithm_directives(character_id);
CREATE INDEX IF NOT EXISTS idx_algorithm_directives_active ON algorithm_directives(character_id, completed, expires_at);

-- ############################################################
-- ACCOUNTS AND FACTION WARS
-- ############################################################

-- Login accounts (src/api/auth, src/middleware/admin.ts).
-- characters.player_id holds users.id.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'USER',
  is_active INTEGER NOT NULL DEFAULT 1, -- BOOLEAN
  last_login TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Wars between factions (src/api/faction)
CREATE TABLE IF NOT EXISTS faction_wars (
  id TEXT PRIMARY KEY,
  attacker_faction_id TEXT NOT NULL REFERENCES factions(id),
  defender_faction_id TEXT NOT NULL REFERENCES factions(id),
  status TEXT NOT NULL DEFAULT 'PENDING',
  attacker_score INTEGER NOT NULL DEFAULT 0,
  defender_score INTEGER NOT NULL DEFAULT 0,
  winner_faction_id TEXT REFERENCES factions(id),
  durable_object_id TEXT,
  started_at TEXT DEFAULT (datetime('now')),
  ends_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),

  name TEXT,
  briefing TEXT,
  victory_score INTEGER NOT NULL DEFAULT 1000,
  last_tick_at TEXT, -- when the factions' own forces last scored
  ended_at TEXT,
  settlement_id TEXT -- set once, by the request that ends the war
);

CREATE INDEX IF NOT EXISTS idx_faction_wars_status ON faction_wars(status);

-- A district both sides want. The first to reach target_points takes it.
CREATE TABLE IF NOT EXISTS war_objectives (
    id TEXT PRIMARY KEY,
    war_id TEXT NOT NULL REFERENCES faction_wars(id) ON DELETE CASCADE,
    sequence_order INTEGER NOT NULL DEFAULT 0,
    region_id TEXT REFERENCES regions(id),
    target_points INTEGER NOT NULL DEFAULT 200,
    bonus_points INTEGER NOT NULL DEFAULT 100,
    attacker_points INTEGER NOT NULL DEFAULT 0,
    defender_points INTEGER NOT NULL DEFAULT 0,
    captured_by_faction_id TEXT REFERENCES factions(id),
    captured_at TEXT,
    captured_with TEXT -- the war_contributions row that took it
);
CREATE INDEX IF NOT EXISTS idx_war_objectives_war ON war_objectives(war_id, sequence_order);

CREATE TABLE IF NOT EXISTS war_contributions (
    id TEXT PRIMARY KEY,
    war_id TEXT NOT NULL REFERENCES faction_wars(id) ON DELETE CASCADE,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    faction_id TEXT NOT NULL REFERENCES factions(id),
    objective_id TEXT REFERENCES war_objectives(id) ON DELETE SET NULL,
    contribution_type TEXT NOT NULL,
    points INTEGER NOT NULL DEFAULT 0, -- 0 for an operation that failed
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_war_contributions_war ON war_contributions(war_id, faction_id);
CREATE INDEX IF NOT EXISTS idx_war_contributions_character ON war_contributions(character_id, created_at);
CREATE INDEX IF NOT EXISTS idx_war_contributions_time ON war_contributions(created_at);

-- ############################################################
-- MISSION RUNS
-- ############################################################

-- A character can only be on one mission at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_char_missions_one_active
    ON character_missions(character_id) WHERE status IN ('ACCEPTED', 'IN_PROGRESS');

CREATE TABLE IF NOT EXISTS mission_checkpoints (
    id TEXT PRIMARY KEY,
    mission_instance_id TEXT NOT NULL REFERENCES character_missions(id) ON DELETE CASCADE,
    sequence_order INTEGER NOT NULL DEFAULT 0,
    checkpoint_type TEXT NOT NULL,
    title TEXT,
    description TEXT,
    checkpoint_data TEXT, -- JSON
    is_optional INTEGER NOT NULL DEFAULT 0, -- BOOLEAN
    is_completed INTEGER NOT NULL DEFAULT 0, -- BOOLEAN
    completed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_mission_checkpoints_instance
    ON mission_checkpoints(mission_instance_id, sequence_order);

CREATE TABLE IF NOT EXISTS mission_log (
    id TEXT PRIMARY KEY,
    mission_instance_id TEXT NOT NULL REFERENCES character_missions(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    event_data TEXT, -- JSON
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_mission_log_instance ON mission_log(mission_instance_id);

-- ############################################################
-- VEHICLE CATALOG INDEXES
-- ############################################################

CREATE INDEX IF NOT EXISTS idx_vehicle_defs_class ON vehicle_definitions(vehicle_class);
CREATE INDEX IF NOT EXISTS idx_vehicle_defs_tier ON vehicle_definitions(required_tier);
CREATE INDEX IF NOT EXISTS idx_vehicle_defs_price ON vehicle_definitions(base_price);

-- ############################################################
-- SEED DATA
-- ############################################################

-- ============================================
-- ATTRIBUTE DEFINITIONS
-- ============================================

INSERT OR IGNORE INTO attribute_definitions (id, code, name, abbreviation, description, category, base_value, display_order) VALUES
('attr-pwr', 'PWR', 'Power', 'PWR', 'Raw physical strength. Affects melee damage, carrying capacity, intimidation.', 'PHYSICAL', 5, 1),
('attr-end', 'END', 'Endurance', 'END', 'Physical stamina and resilience. Affects health, stamina pool, poison resistance.', 'PHYSICAL', 5, 2),
('attr-agi', 'AGI', 'Agility', 'AGI', 'Flexibility and fine motor control. Affects dodge, stealth, lockpicking.', 'PHYSICAL', 5, 3),
('attr-vel', 'VEL', 'Velocity', 'VEL', 'Speed and reaction time. Affects driving, initiative, attack speed.', 'PHYSICAL', 5, 4),
('attr-int', 'INT', 'Intelligence', 'INT', 'Raw cognitive ability. Affects hacking, crafting, knowledge skills.', 'MENTAL', 5, 5),
('attr-prc', 'PRC', 'Perception', 'PRC', 'Awareness and attention to detail. Affects spotting, tracking, investigation.', 'MENTAL', 5, 6),
('attr-rsn', 'RSN', 'Reason', 'RSN', 'Problem-solving under pressure. Affects tactical decisions, jury-rigging.', 'MENTAL', 5, 7),
('attr-pre', 'PRE', 'Presence', 'PRE', 'Force of personality. Affects persuasion, intimidation, performance.', 'SOCIAL', 5, 8),
('attr-emp', 'EMP', 'Empathy', 'EMP', 'Emotional intelligence. Affects reading people, relationships, humanity recovery.', 'SOCIAL', 5, 9);

-- ============================================
-- TRACKS
-- ============================================

INSERT OR IGNORE INTO tracks (id, code, name, tagline, description, philosophy, unlock_tier, color_primary) VALUES
('track-vector', 'VECTOR', 'Vector', 'Speed is survival', 'Masters of movement. Vectors prioritize getting packages where they need to go as fast as physically possible.', 'The shortest distance between two points is through whatever is in your way.', 3, '#00FF88'),
('track-sentinel', 'SENTINEL', 'Sentinel', 'The package is sacred', 'Protectors and defenders. Sentinels ensure cargo and people reach their destination intact, no matter what.', 'Nothing touches my cargo. Nothing.', 3, '#0088FF'),
('track-netweaver', 'NETWEAVER', 'Netweaver', 'Information wants to be free', 'Digital infiltrators. Netweavers specialize in data, hacking, and manipulating the network that runs everything.', 'The best route is the one no one else can see.', 3, '#8800FF'),
('track-interface', 'INTERFACE', 'Interface', 'Every deal is a delivery', 'Social engineers. Interfaces excel at negotiation, manipulation, and getting people to do what they want.', 'The package is just an excuse to have a conversation.', 3, '#FF8800'),
('track-machinist', 'MACHINIST', 'Machinist', 'Build it. Break it. Own it.', 'Technical specialists. Machinists maintain, modify, and weaponize vehicles, drones, and augments.', 'If it has moving parts, I can make it do something new.', 3, '#FF0088');

-- ============================================
-- SPECIALIZATIONS
-- ============================================

-- Vector Specializations
INSERT OR IGNORE INTO specializations (id, code, name, track_id, tagline, unlock_tier) VALUES
('spec-slipstream', 'SLIPSTREAM', 'Slipstream', 'track-vector', 'Traffic flows around you', 6),
('spec-parkour', 'PARKOUR_VECTOR', 'Parkour Vector', 'track-vector', 'Walls are just suggestions', 6),
('spec-pilot', 'PILOT', 'Pilot', 'track-vector', 'Why drive when you can fly?', 6);

-- Sentinel Specializations
INSERT OR IGNORE INTO specializations (id, code, name, track_id, tagline, unlock_tier) VALUES
('spec-bulwark', 'BULWARK', 'Bulwark', 'track-sentinel', 'Immovable object', 6),
('spec-shepherd', 'SHEPHERD', 'Shepherd', 'track-sentinel', 'VIP security specialist', 6),
('spec-hazmat', 'HAZMAT', 'Hazmat Handler', 'track-sentinel', 'Dangerous cargo expert', 6);

-- Netweaver Specializations
INSERT OR IGNORE INTO specializations (id, code, name, track_id, tagline, unlock_tier) VALUES
('spec-phantom', 'PHANTOM', 'Phantom', 'track-netweaver', 'Ghost in the machine', 6),
('spec-spider', 'SPIDER', 'Spider', 'track-netweaver', 'Web of access points', 6),
('spec-oracle', 'ORACLE', 'Oracle', 'track-netweaver', 'See the future in data', 6);

-- Interface Specializations
INSERT OR IGNORE INTO specializations (id, code, name, track_id, tagline, unlock_tier) VALUES
('spec-broker', 'BROKER', 'Broker', 'track-interface', 'Deals within deals', 6),
('spec-mask', 'MASK', 'Mask', 'track-interface', 'Anyone you need to be', 6),
('spec-handler', 'HANDLER', 'Handler', 'track-interface', 'Loyalty is a tool', 6);

-- Machinist Specializations
INSERT OR IGNORE INTO specializations (id, code, name, track_id, tagline, unlock_tier) VALUES
('spec-swarmlord', 'SWARM_LORD', 'Swarm Lord', 'track-machinist', 'Distributed presence', 6),
('spec-centaur', 'CENTAUR', 'Centaur', 'track-machinist', 'One with the vehicle', 6),
('spec-fabricator', 'FABRICATOR', 'Fabricator', 'track-machinist', 'Build anything from nothing', 6);

-- ============================================
-- TIER DEFINITIONS
-- ============================================

INSERT OR IGNORE INTO tier_definitions (id, tier_number, name, rating_minimum, rating_maximum, description, narrative_milestone, attribute_points_granted, skill_points_granted) VALUES
('tier-1', 1, 'Applicant', 0.0, 2.99, 'Fresh meat. Probationary status.', 'Joined Omnideliver', 0, 0),
('tier-2', 2, 'Provisional', 3.0, 3.49, 'Barely trusted with real deliveries.', 'First successful delivery', 1, 2),
('tier-3', 3, 'Courier', 3.5, 3.99, 'A real courier now. Choose your Track.', 'Track Selection', 2, 3),
('tier-4', 4, 'Runner', 4.0, 4.24, 'Trusted with sensitive cargo.', 'First classified delivery', 1, 2),
('tier-5', 5, 'Specialist', 4.25, 4.49, 'Access to the Interstitial Network.', 'Interstitial access granted', 2, 3),
('tier-6', 6, 'Elite', 4.5, 4.69, 'Choose your Specialization.', 'Specialization Selection', 2, 3),
('tier-7', 7, 'Prime', 4.7, 4.84, 'Top 10% of all couriers.', 'Corporate recognition', 2, 3),
('tier-8', 8, 'Apex', 4.85, 4.94, 'Near-mythical reputation.', 'Legend status achieved', 2, 3),
('tier-9', 9, 'Convergence', 4.95, 4.99, 'The Algorithm notices you.', 'The Convergence begins', 3, 4),
('tier-10', 10, 'Transcendent', 5.0, 5.0, 'Perfect. What comes next?', 'The Choice', 5, 5);

-- ============================================
-- CURRENCY DEFINITIONS
-- ============================================

INSERT OR IGNORE INTO currency_definitions (id, code, name, symbol, description, currency_type, is_primary) VALUES
('curr-cred', 'CRED', 'Credits', '₢', 'Universal digital currency', 'STANDARD', 1),
('curr-ocoin', 'OCOIN', 'OmniCoin', 'Ⓞ', 'Omnideliver internal corporate scrip', 'CORPORATE', 0),
('curr-ghost', 'GHOST', 'GhostCoin', 'Ǥ', 'Untraceable cryptocurrency', 'CRYPTO', 0),
('curr-karma', 'KARMA', 'Karma Points', '☯', 'Reputation-based reward points', 'REWARD', 0);

-- ============================================
-- FACTIONS
-- ============================================

INSERT OR IGNORE INTO factions (id, code, name, short_name, tagline, faction_type, alignment_corporate, alignment_law, joinable_by_player, colors_primary, military_power, allied_factions, enemy_factions, description) VALUES
('fact-omni', 'OMNI', 'Omnideliver Corporation', 'Omni', 'Always On Time', 'MEGACORP', 100, 50, 0, '#FF6600', 70, '["fact-network","fact-ncpd"]', '["fact-union","fact-circuit"]',
    'Your employer, and everyone else''s. Omnideliver moves nine packages in ten and would like the tenth.'),
('fact-network', 'NETWORK', 'The Network', 'Network', 'All Nodes Connected', 'COLLECTIVE', 80, 30, 0, '#00FFFF', 45, '["fact-omni","fact-ascend"]', '["fact-saints"]',
    'They own the cables, the towers and the quiet between calls. Nothing connects without them.'),
('fact-union', 'UNION', 'Courier''s Union', 'Union', 'Solidarity Forever', 'GUILD', -20, 20, 1, '#FF0000', 45, '["fact-saints"]', '["fact-omni"]',
    'Couriers who read their contracts. They want breaks, helmets, and a rating system with an appeal button.'),
('fact-circuit', 'CIRCUIT', 'Shadow Circuit', 'Circuit', 'What You Need, When You Need It', 'SYNDICATE', -80, -60, 1, '#8B00FF', 60, '["fact-saints"]', '["fact-tigers","fact-ncpd","fact-omni"]',
    'Smugglers with a reputation for delivering. If it has no paperwork, they have a price for it.'),
('fact-collective', 'COLLECTIVE', 'Collective Flesh', 'Collective', 'Transcend the Meat', 'CULT', -100, -80, 0, '#00FF00', 40, '[]', '["fact-trauma","fact-ascend"]',
    'They call the body a draft. Most people cross the street; some cross it to join.'),
('fact-trauma', 'TRAUMA', 'Trauma Team International', 'Trauma', 'Your Life Is Our Priority', 'CORPORATION', 60, 70, 0, '#FF0000', 55, '["fact-ncpd"]', '["fact-collective"]',
    'Paramedics with armour plating. They will save your life, then invoice it.'),
('fact-ncpd', 'NCPD', 'Metro Police Department', 'NCPD', 'To Protect and Serve', 'LAW_ENFORCEMENT', 30, 100, 0, '#4488FF', 75, '["fact-omni","fact-trauma"]', '["fact-circuit","fact-tigers"]',
    'Outnumbered, underpaid and heavily armed. They protect the districts that can afford it.'),
('fact-tigers', 'TIGERS', 'Chrome Tigers', 'Tigers', 'Strength Through Steel', 'GANG', -50, -70, 1, '#FFD700', 65, '[]', '["fact-circuit","fact-ncpd"]',
    'A street gang that treats chrome as a religion and territory as a sacrament.'),
('fact-saints', 'SAINTS', 'Digital Saints', 'Saints', 'Free the Data', 'MOVEMENT', -60, -20, 1, '#FFFFFF', 40, '["fact-union","fact-circuit"]', '["fact-network","fact-ascend"]',
    'Hackers who think every locked file is a hostage. They work at night and leave notes.'),
('fact-ascend', 'ASCEND', 'Church of Ascension', 'Ascension', 'The Algorithm Provides', 'CULT', 40, 10, 0, '#D4A017', 50, '["fact-network"]', '["fact-saints","fact-collective"]',
    'They hear the Algorithm and call it scripture. The collection plate takes biometrics.');

-- ============================================
-- HUMANITY THRESHOLDS
-- ============================================

INSERT OR IGNORE INTO humanity_thresholds (id, threshold_value, threshold_name, description, can_recover) VALUES
('hum-100', 100, 'Baseline Human', 'Normal human function, full emotional range', 1),
('hum-80', 80, 'Chrome-Touched', 'Mild dissociation, dreams occasionally glitch', 1),
('hum-60', 60, 'Wired', 'Emotional blunting, occasional aggression spikes', 1),
('hum-40', 40, 'Ghost in Shell', 'Identity confusion, paranoid thoughts', 1),
('hum-20', 20, 'Edge Case', 'Violent episodes, reality breaks', 1),
('hum-0', 0, 'Cyberpsycho', 'Full psychotic break, hostile NPC takeover', 0);

-- ============================================
-- DIFFICULTY DEFINITIONS
-- ============================================

INSERT OR IGNORE INTO difficulty_definitions (id, code, name, description, damage_to_player, damage_from_player, credit_rewards, xp_rewards, permadeath, achievement_eligible) VALUES
('diff-story', 'STORY', 'Story Mode', 'Focus on the narrative, minimal challenge', 0.5, 1.5, 1.0, 1.0, 0, 0),
('diff-easy', 'EASY', 'Easy', 'Casual experience, forgiving combat', 0.75, 1.25, 1.0, 1.0, 0, 1),
('diff-normal', 'NORMAL', 'Normal', 'Balanced challenge, default experience', 1.0, 1.0, 1.0, 1.0, 0, 1),
('diff-hard', 'HARD', 'Hard', 'Increased challenge, smarter enemies', 1.25, 0.85, 1.15, 1.15, 0, 1),
('diff-nightmare', 'NIGHTMARE', 'Nightmare', 'Brutal difficulty, every mistake costs', 1.5, 0.7, 1.3, 1.3, 0, 1),
('diff-ironman', 'IRONMAN', 'Ironman', 'One life, one save, total commitment', 1.0, 1.0, 1.5, 1.5, 1, 1);

-- ============================================
-- BODY LOCATIONS
-- ============================================

INSERT OR IGNORE INTO body_locations (id, code, name, augment_slots, critical_organ, surgery_risk_base) VALUES
('body-head', 'HEAD', 'Head', 2, 1, 30),
('body-brain', 'BRAIN', 'Brain', 3, 1, 50),
('body-eyes', 'EYES', 'Eyes', 2, 0, 20),
('body-ears', 'EARS', 'Ears', 2, 0, 10),
('body-spine', 'SPINE', 'Spine', 3, 1, 40),
('body-torso', 'TORSO', 'Torso', 4, 1, 25),
('body-heart', 'HEART', 'Heart', 1, 1, 60),
('body-arms', 'ARMS', 'Arms', 4, 0, 15),
('body-hands', 'HANDS', 'Hands', 2, 0, 10),
('body-legs', 'LEGS', 'Legs', 4, 0, 15),
('body-skin', 'SKIN', 'Skin', 2, 0, 15),
('body-nervous', 'NERVOUS_SYSTEM', 'Nervous System', 2, 1, 45);

-- ============================================
-- AUGMENT MANUFACTURERS
-- ============================================

INSERT OR IGNORE INTO augment_manufacturers (id, code, name, tagline, quality_rating, ethics_rating, price_tier, primary_category, is_corporate_approved) VALUES
('mfr-kiroshi', 'KIROSHI', 'Kiroshi Optics', 'See Everything', 90, 70, 4, 'SENSORY', 1),
('mfr-dynalar', 'DYNALAR', 'Dynalar Technologies', 'Move Beyond Limits', 85, 60, 4, 'SKELETAL', 1),
('mfr-biosig', 'BIOSIG', 'BioTech Sigma', 'Think Faster', 95, 50, 5, 'NEURAL', 1),
('mfr-militech', 'MILITECH', 'Militech Cybernetics', 'Superior Firepower', 85, 30, 4, 'MUSCULAR', 1),
('mfr-zetatech', 'ZETATECH', 'Zetatech Industries', 'Chrome for Everyone', 50, 40, 1, 'INTERFACE', 1),
('mfr-raven', 'RAVEN', 'Raven Microcybernetics', 'Unseen, Unheard', 80, 45, 4, 'NEURAL', 1),
('mfr-trauma', 'TRAUMA', 'Trauma Team Medical', 'Your Life, Our Priority', 95, 80, 5, 'ORGAN', 1),
('mfr-ghost', 'GHOST', 'Ghost Circuit', 'Off the Grid', 60, 10, 2, 'INTERFACE', 0),
('mfr-collective', 'COLLECTIVE', 'Collective Flesh', 'Embrace the Change', 40, 5, 3, 'EXPERIMENTAL', 0);

-- ============================================
-- WEATHER CONDITIONS
-- ============================================

INSERT OR IGNORE INTO weather_conditions (id, code, name, severity, is_hazardous, visibility_modifier, speed_modifier) VALUES
('weather-clear', 'CLEAR', 'Clear', 1, 0, 1.0, 1.0),
('weather-cloudy', 'CLOUDY', 'Cloudy', 1, 0, 0.95, 1.0),
('weather-fog', 'FOG', 'Fog', 2, 0, 0.5, 0.8),
('weather-rain-light', 'RAIN_LIGHT', 'Light Rain', 2, 0, 0.8, 0.9),
('weather-rain-heavy', 'RAIN_HEAVY', 'Heavy Rain', 3, 0, 0.6, 0.7),
('weather-thunderstorm', 'THUNDERSTORM', 'Thunderstorm', 4, 1, 0.4, 0.6),
('weather-smog', 'SMOG_HEAVY', 'Heavy Smog', 3, 1, 0.3, 0.8),
('weather-acid-rain', 'ACID_RAIN', 'Acid Rain', 4, 1, 0.7, 0.8),
('weather-em-storm', 'EM_STORM', 'Electromagnetic Storm', 5, 1, 0.9, 1.0);

-- ============================================
-- DAMAGE TYPES
-- ============================================

INSERT OR IGNORE INTO damage_type_definitions (id, code, name, is_physical, is_energy, armor_effectiveness) VALUES
('dmg-kinetic', 'KIN', 'Kinetic', 1, 0, 1.0),
('dmg-energy', 'ENERGY', 'Energy', 0, 1, 0.7),
('dmg-thermal', 'THERMAL', 'Thermal', 0, 1, 0.6),
('dmg-elec', 'ELEC', 'Electrical', 0, 1, 0.5),
('dmg-chem', 'CHEM', 'Chemical', 0, 0, 0.8),
('dmg-emp', 'EMP', 'EMP', 0, 1, 0.0),
('dmg-sonic', 'SONIC', 'Sonic', 0, 0, 0.4),
('dmg-rad', 'RAD', 'Radiation', 0, 0, 0.3),
('dmg-neural', 'NEURAL', 'Neural', 0, 0, 0.0),
('dmg-bleed', 'BLEED', 'Bleeding', 1, 0, 0.2),
('dmg-true', 'TRUE', 'True', 0, 0, 0.0);

-- ============================================
-- COMMON CONDITIONS
-- ============================================

INSERT OR IGNORE INTO condition_definitions (id, code, name, condition_type, severity, is_positive, default_duration_seconds) VALUES
('cond-stunned', 'STUNNED', 'Stunned', 'CROWD_CONTROL', 3, 0, 6),
('cond-suppressed', 'SUPPRESSED', 'Suppressed', 'DEBUFF', 2, 0, 12),
('cond-bleeding', 'BLEEDING', 'Bleeding', 'DOT', 2, 0, 30),
('cond-burning', 'BURNING', 'Burning', 'DOT', 3, 0, 12),
('cond-poisoned', 'POISONED', 'Poisoned', 'DOT', 2, 0, 60),
('cond-slowed', 'SLOWED', 'Slowed', 'MOVEMENT_IMPAIR', 2, 0, 15),
('cond-immobilized', 'IMMOBILIZED', 'Immobilized', 'MOVEMENT_IMPAIR', 4, 0, 6),
('cond-blind', 'BLIND', 'Blinded', 'DEBUFF', 4, 0, 10),
('cond-panicked', 'PANICKED', 'Panicked', 'MENTAL', 3, 0, 15),
('cond-enraged', 'ENRAGED', 'Enraged', 'MENTAL', 2, 0, 20),
('cond-withdrawal', 'WITHDRAWAL', 'Withdrawal', 'ADDICTION', 3, 0, 3600);

-- ############################################################
-- VEHICLES
-- ############################################################

INSERT OR IGNORE INTO vehicle_definitions (
    id, code, name, manufacturer, model_year, description,
    vehicle_class, vehicle_type, size_category, rarity,
    top_speed_kmh, acceleration_0_100_seconds, handling_rating, braking_rating, offroad_capability,
    max_hull_points, armor_rating,
    passenger_capacity, cargo_capacity_kg, cargo_volume_liters, towing_capacity_kg,
    power_source, fuel_capacity, fuel_consumption_per_km, range_km, recharge_time_hours,
    required_tier, required_skill_level, base_price, insurance_cost_monthly, maintenance_cost_monthly,
    autopilot_level, network_connected, stealth_capable
) VALUES
(
    'veh_bike_courier', 'COURIER_BIKE', 'OmniDeliver Courier Bike', 'OmniDeliver', 2087,
    'Standard-issue electric bicycle for new couriers. Reliable but basic.',
    'BIKE', 'ELECTRIC_BICYCLE', 'SMALL', 'COMMON',
    35, 8.0, 70, 60, 20,
    30, 0,
    1, 15, 25, 0,
    'ELECTRIC', 20.0, 0.02, 1000, 2.0,
    1, 0, 500, 10, 5,
    0, 1, 0
),
(
    'veh_bike_speed', 'VELOCITY_SPRINT', 'Velocity Sprint', 'Dynamo', 2086,
    'Lightweight racing e-bike. Fast but fragile with minimal cargo space.',
    'BIKE', 'RACING_BICYCLE', 'SMALL', 'UNCOMMON',
    55, 5.0, 80, 70, 10,
    20, 0,
    1, 8, 12, 0,
    'ELECTRIC', 15.0, 0.03, 500, 1.5,
    1, 0, 2500, 25, 15,
    1, 1, 0
),
(
    'veh_bike_cargo', 'MULE_HAULER', 'Mule Hauler', 'WorkHorse', 2085,
    'Heavy-duty cargo bike with extended rear rack. Slow but carries more.',
    'BIKE', 'CARGO_BICYCLE', 'MEDIUM', 'COMMON',
    25, 12.0, 50, 50, 15,
    40, 0,
    1, 50, 80, 0,
    'ELECTRIC', 30.0, 0.04, 750, 3.0,
    1, 0, 1500, 15, 10,
    0, 1, 0
);

-- MOTORCYCLES (Tier 2)
INSERT OR IGNORE INTO vehicle_definitions (
    id, code, name, manufacturer, model_year, description,
    vehicle_class, vehicle_type, size_category, rarity,
    top_speed_kmh, acceleration_0_100_seconds, handling_rating, braking_rating, offroad_capability,
    max_hull_points, armor_rating,
    passenger_capacity, cargo_capacity_kg, cargo_volume_liters, towing_capacity_kg,
    power_source, fuel_capacity, fuel_consumption_per_km, range_km, recharge_time_hours,
    required_tier, required_skill_level, base_price, insurance_cost_monthly, maintenance_cost_monthly,
    autopilot_level, network_connected, stealth_capable
) VALUES
(
    'veh_moto_standard', 'STREET_RUNNER', 'Street Runner 400e', 'Yaiba', 2087,
    'Reliable electric motorcycle. Good balance of speed and cargo.',
    'MOTORCYCLE', 'ELECTRIC_MOTORCYCLE', 'MEDIUM', 'COMMON',
    140, 4.5, 75, 70, 25,
    60, 2,
    2, 25, 40, 0,
    'ELECTRIC', 40.0, 0.05, 800, 1.0,
    2, 1, 8000, 80, 40,
    1, 1, 0
),
(
    'veh_moto_sport', 'KUSANAGI_CT3X', 'Kusanagi CT-3X', 'Yaiba', 2087,
    'High-performance sport bike. Incredible speed, minimal cargo.',
    'MOTORCYCLE', 'SPORT_MOTORCYCLE', 'MEDIUM', 'RARE',
    220, 2.8, 85, 80, 15,
    50, 1,
    2, 10, 15, 0,
    'ELECTRIC', 35.0, 0.08, 440, 0.5,
    3, 2, 25000, 250, 100,
    2, 1, 1
),
(
    'veh_moto_touring', 'ROAD_KING', 'Road King Tourer', 'Brennan', 2086,
    'Comfortable touring motorcycle with large saddlebags.',
    'MOTORCYCLE', 'TOURING_MOTORCYCLE', 'MEDIUM', 'UNCOMMON',
    160, 5.5, 65, 65, 30,
    80, 3,
    2, 60, 100, 0,
    'HYBRID', 50.0, 0.06, 830, 1.5,
    2, 1, 15000, 150, 75,
    1, 1, 0
);

-- SCOOTERS (Tier 1-2)
INSERT OR IGNORE INTO vehicle_definitions (
    id, code, name, manufacturer, model_year, description,
    vehicle_class, vehicle_type, size_category, rarity,
    top_speed_kmh, acceleration_0_100_seconds, handling_rating, braking_rating, offroad_capability,
    max_hull_points, armor_rating,
    passenger_capacity, cargo_capacity_kg, cargo_volume_liters, towing_capacity_kg,
    power_source, fuel_capacity, fuel_consumption_per_km, range_km, recharge_time_hours,
    required_tier, required_skill_level, base_price, insurance_cost_monthly, maintenance_cost_monthly,
    autopilot_level, network_connected, stealth_capable
) VALUES
(
    'veh_scooter_basic', 'ZIP_50', 'Zip 50', 'MicroMoto', 2087,
    'Compact electric scooter. Perfect for quick urban deliveries.',
    'SCOOTER', 'ELECTRIC_SCOOTER', 'SMALL', 'COMMON',
    50, 7.0, 80, 65, 5,
    25, 0,
    1, 20, 35, 0,
    'ELECTRIC', 15.0, 0.02, 750, 1.0,
    1, 0, 2000, 20, 10,
    1, 1, 0
),
(
    'veh_scooter_cargo', 'PORTER_MAX', 'Porter Max', 'WorkHorse', 2086,
    'Three-wheeled cargo scooter with large front container.',
    'SCOOTER', 'CARGO_SCOOTER', 'MEDIUM', 'UNCOMMON',
    45, 9.0, 60, 55, 10,
    45, 1,
    1, 80, 150, 0,
    'ELECTRIC', 25.0, 0.04, 625, 2.0,
    2, 0, 5500, 55, 30,
    1, 1, 0
);

-- CARS (Tier 3-4)
INSERT OR IGNORE INTO vehicle_definitions (
    id, code, name, manufacturer, model_year, description,
    vehicle_class, vehicle_type, size_category, rarity,
    top_speed_kmh, acceleration_0_100_seconds, handling_rating, braking_rating, offroad_capability,
    max_hull_points, armor_rating,
    passenger_capacity, cargo_capacity_kg, cargo_volume_liters, towing_capacity_kg,
    power_source, fuel_capacity, fuel_consumption_per_km, range_km, recharge_time_hours,
    required_tier, required_skill_level, base_price, insurance_cost_monthly, maintenance_cost_monthly,
    autopilot_level, network_connected, stealth_capable
) VALUES
(
    'veh_car_compact', 'THORTON_COLBY', 'Thorton Colby CX', 'Thorton', 2087,
    'Compact hatchback with surprising cargo space. Economical choice.',
    'CAR', 'COMPACT_CAR', 'MEDIUM', 'COMMON',
    160, 8.0, 60, 60, 20,
    100, 3,
    4, 150, 350, 500,
    'ELECTRIC', 60.0, 0.08, 750, 1.0,
    3, 1, 18000, 180, 90,
    2, 1, 0
),
(
    'veh_car_sedan', 'ARCHER_QUARTZ', 'Archer Quartz', 'Archer', 2087,
    'Mid-size sedan with excellent comfort and moderate cargo.',
    'CAR', 'SEDAN', 'MEDIUM', 'UNCOMMON',
    200, 6.0, 65, 70, 15,
    120, 4,
    5, 200, 500, 750,
    'ELECTRIC', 80.0, 0.10, 800, 1.5,
    3, 1, 35000, 350, 175,
    3, 1, 0
),
(
    'veh_car_muscle', 'QUADRA_TYPE66', 'Quadra Type-66', 'Quadra', 2085,
    'Classic muscle car design with modern tech. Fast and loud.',
    'CAR', 'MUSCLE_CAR', 'MEDIUM', 'RARE',
    280, 3.5, 55, 65, 10,
    140, 5,
    2, 80, 200, 500,
    'HYBRID', 70.0, 0.15, 470, 0.5,
    4, 2, 75000, 750, 400,
    2, 1, 0
),
(
    'veh_car_sports', 'RAYFIELD_CALIBURN', 'Rayfield Caliburn', 'Rayfield', 2087,
    'Hypercar performance in a sleek package. Status symbol.',
    'CAR', 'SPORTS_CAR', 'MEDIUM', 'LEGENDARY',
    350, 2.2, 90, 95, 5,
    80, 2,
    2, 30, 80, 0,
    'ELECTRIC', 50.0, 0.20, 250, 0.3,
    5, 3, 250000, 2500, 1500,
    4, 1, 1
);

-- VANS (Tier 2-4) - Key for delivery gameplay
INSERT OR IGNORE INTO vehicle_definitions (
    id, code, name, manufacturer, model_year, description,
    vehicle_class, vehicle_type, size_category, rarity,
    top_speed_kmh, acceleration_0_100_seconds, handling_rating, braking_rating, offroad_capability,
    max_hull_points, armor_rating,
    passenger_capacity, cargo_capacity_kg, cargo_volume_liters, towing_capacity_kg,
    power_source, fuel_capacity, fuel_consumption_per_km, range_km, recharge_time_hours,
    required_tier, required_skill_level, base_price, insurance_cost_monthly, maintenance_cost_monthly,
    autopilot_level, network_connected, stealth_capable
) VALUES
(
    'veh_van_small', 'THORTON_GALENA', 'Thorton Galena', 'Thorton', 2086,
    'Compact cargo van. The workhorse of urban delivery.',
    'VAN', 'CARGO_VAN', 'LARGE', 'COMMON',
    130, 10.0, 50, 55, 25,
    150, 4,
    2, 500, 2000, 1000,
    'ELECTRIC', 100.0, 0.12, 830, 2.0,
    2, 1, 25000, 250, 125,
    2, 1, 0
),
(
    'veh_van_medium', 'VILLEFORT_COLUMBUS', 'Villefort Columbus', 'Villefort', 2087,
    'Mid-size delivery van with climate control cargo bay.',
    'VAN', 'DELIVERY_VAN', 'LARGE', 'UNCOMMON',
    140, 9.0, 55, 60, 20,
    180, 5,
    3, 800, 4000, 1500,
    'HYBRID', 120.0, 0.14, 860, 2.5,
    3, 1, 45000, 450, 225,
    3, 1, 0
),
(
    'veh_van_armored', 'MILITECH_BEHEMOTH', 'Militech Behemoth', 'Militech', 2086,
    'Armored cargo van for high-value deliveries. Built like a tank.',
    'VAN', 'ARMORED_VAN', 'LARGE', 'RARE',
    120, 12.0, 40, 50, 35,
    300, 15,
    4, 600, 3000, 2000,
    'HYBRID', 150.0, 0.20, 750, 3.0,
    4, 2, 120000, 1200, 600,
    2, 1, 0
);

-- TRUCKS (Tier 4-5) - Heavy cargo
INSERT OR IGNORE INTO vehicle_definitions (
    id, code, name, manufacturer, model_year, description,
    vehicle_class, vehicle_type, size_category, rarity,
    top_speed_kmh, acceleration_0_100_seconds, handling_rating, braking_rating, offroad_capability,
    max_hull_points, armor_rating,
    passenger_capacity, cargo_capacity_kg, cargo_volume_liters, towing_capacity_kg,
    power_source, fuel_capacity, fuel_consumption_per_km, range_km, recharge_time_hours,
    required_tier, required_skill_level, base_price, insurance_cost_monthly, maintenance_cost_monthly,
    autopilot_level, network_connected, stealth_capable
) VALUES
(
    'veh_truck_pickup', 'THORTON_MACKINAW', 'Thorton Mackinaw', 'Thorton', 2086,
    'Rugged pickup truck. Great for oversized cargo.',
    'TRUCK', 'PICKUP_TRUCK', 'LARGE', 'COMMON',
    150, 8.0, 45, 50, 60,
    200, 6,
    4, 1000, 2500, 3000,
    'HYBRID', 100.0, 0.18, 555, 2.0,
    3, 1, 40000, 400, 200,
    2, 1, 0
),
(
    'veh_truck_box', 'KAUKAZ_BRATSK', 'Kaukaz Bratsk', 'Kaukaz', 2085,
    'Box truck for large deliveries. The backbone of logistics.',
    'TRUCK', 'BOX_TRUCK', 'XLARGE', 'UNCOMMON',
    100, 15.0, 35, 40, 40,
    250, 8,
    3, 2000, 15000, 5000,
    'DIESEL', 200.0, 0.25, 800, 0.0,
    4, 2, 80000, 800, 400,
    2, 1, 0
),
(
    'veh_truck_semi', 'KAUKAZ_ZEYA', 'Kaukaz Zeya', 'Kaukaz', 2084,
    'Semi-truck for massive cargo hauls. Requires special license.',
    'TRUCK', 'SEMI_TRUCK', 'XLARGE', 'RARE',
    120, 20.0, 25, 35, 30,
    400, 10,
    2, 5000, 50000, 20000,
    'DIESEL', 400.0, 0.35, 1140, 0.0,
    5, 3, 200000, 2000, 1000,
    2, 1, 0
);

-- SUVs (Tier 3-4) - All-terrain capability
INSERT OR IGNORE INTO vehicle_definitions (
    id, code, name, manufacturer, model_year, description,
    vehicle_class, vehicle_type, size_category, rarity,
    top_speed_kmh, acceleration_0_100_seconds, handling_rating, braking_rating, offroad_capability,
    max_hull_points, armor_rating,
    passenger_capacity, cargo_capacity_kg, cargo_volume_liters, towing_capacity_kg,
    power_source, fuel_capacity, fuel_consumption_per_km, range_km, recharge_time_hours,
    required_tier, required_skill_level, base_price, insurance_cost_monthly, maintenance_cost_monthly,
    autopilot_level, network_connected, stealth_capable
) VALUES
(
    'veh_suv_standard', 'VILLEFORT_ALVARADO', 'Villefort Alvarado', 'Villefort', 2087,
    'Versatile SUV with all-terrain capability. Luxury meets utility.',
    'SUV', 'CROSSOVER_SUV', 'LARGE', 'UNCOMMON',
    180, 7.0, 55, 60, 50,
    160, 6,
    5, 400, 1200, 2000,
    'HYBRID', 90.0, 0.14, 640, 1.5,
    3, 1, 55000, 550, 275,
    3, 1, 0
),
(
    'veh_suv_tactical', 'MILITECH_WYVERN', 'Militech Wyvern', 'Militech', 2086,
    'Tactical SUV with military-grade armor. For hostile deliveries.',
    'SUV', 'TACTICAL_SUV', 'LARGE', 'EPIC',
    160, 8.0, 50, 55, 70,
    280, 18,
    6, 350, 1000, 3000,
    'HYBRID', 120.0, 0.18, 670, 2.0,
    4, 2, 150000, 1500, 750,
    2, 1, 0
);

-- QUADCOPTER (Tier 4+) - Aerial delivery
INSERT OR IGNORE INTO vehicle_definitions (
    id, code, name, manufacturer, model_year, description,
    vehicle_class, vehicle_type, size_category, rarity,
    top_speed_kmh, acceleration_0_100_seconds, handling_rating, braking_rating, offroad_capability,
    max_hull_points, armor_rating,
    passenger_capacity, cargo_capacity_kg, cargo_volume_liters, towing_capacity_kg,
    power_source, fuel_capacity, fuel_consumption_per_km, range_km, recharge_time_hours,
    required_tier, required_skill_level, base_price, insurance_cost_monthly, maintenance_cost_monthly,
    autopilot_level, network_connected, stealth_capable
) VALUES
(
    'veh_quad_cargo', 'AV_SURVEYOR', 'AV Surveyor', 'Zetatech', 2087,
    'Cargo quadcopter for aerial delivery. Bypasses traffic.',
    'QUADCOPTER', 'CARGO_DRONE', 'MEDIUM', 'RARE',
    200, 3.0, 80, 90, 100,
    60, 2,
    0, 100, 200, 0,
    'ELECTRIC', 50.0, 0.10, 500, 1.0,
    4, 2, 100000, 1000, 500,
    4, 1, 1
),
(
    'veh_quad_passenger', 'DELAMAIN_EXCELSIOR', 'Delamain Excelsior', 'Delamain', 2087,
    'Autonomous air taxi. Premium transport solution.',
    'QUADCOPTER', 'AIR_TAXI', 'LARGE', 'LEGENDARY',
    250, 2.5, 85, 85, 100,
    100, 5,
    4, 150, 400, 0,
    'ELECTRIC', 80.0, 0.15, 530, 0.5,
    5, 3, 500000, 5000, 2500,
    5, 1, 1
);

-- ############################################################
-- SKILLS AND MISSIONS
-- ############################################################

INSERT OR IGNORE INTO skill_definitions (id, code, name, description, category, governing_attribute_id) VALUES
('skill-driving', 'DRIVING', 'Driving', 'Handling a vehicle at speed.', 'VEHICLE', 'attr-vel'),
('skill-stealth', 'STEALTH', 'Stealth', 'Moving without being seen.', 'MOVEMENT', 'attr-agi'),
('skill-hacking', 'HACKING', 'Hacking', 'Getting past digital security.', 'HACKING', 'attr-int'),
('skill-streetwise', 'STREETWISE', 'Streetwise', 'Reading and handling the street.', 'SOCIAL', 'attr-pre'),
('skill-observation', 'OBSERVATION', 'Observation', 'Spotting trouble early.', 'SURVIVAL', 'attr-prc'),
('skill-melee', 'MELEE', 'Melee', 'Batons, blades and fists.', 'COMBAT', 'attr-pwr'),
('skill-firearms', 'FIREARMS', 'Firearms', 'Hitting what you aim at.', 'COMBAT', 'attr-vel');

INSERT OR IGNORE INTO mission_definitions
    (id, code, name, description, briefing_text, mission_type, cargo_type, cargo_weight_kg, difficulty_rating, tier_requirement, is_repeatable, time_limit_minutes, distance_km, base_pay, xp_reward, rating_reward, failure_rating_penalty, damage_penalty_per_percent, source_faction_id, reputation_rewards, failure_reputation_penalty) VALUES
('msn-noodles', 'NIGHT_SHIFT_NOODLES', 'Noodles for the Night Shift', 'Eleven bowls for a server farm crew. They tip on temperature.', 'Wong''s has the order boxed. Get it across the district while it steams.', 'DELIVERY_EXPRESS', 'FOOD_HOT', 4, 2, 1, 1, 25, 3, 60, 25, 0.02, 0.05, 0, 'fact-union', '{"fact-union":7,"fact-omni":-2}', '{"fact-union":-5}'),
('msn-signature', 'SIGNATURE_REQUIRED', 'Signature Required', 'A paper contract, because someone does not trust the network.', 'Hand it to the named recipient. Nobody else.', 'DELIVERY_STANDARD', 'DOCUMENT', 1, 2, 1, 1, 40, 5, 80, 30, 0.02, 0.05, 1, 'fact-omni', '{"fact-omni":7,"fact-union":-2}', '{"fact-omni":-5}'),
('msn-clinic', 'HOLLOWS_CLINIC', 'Medical Run to Hollows Clinic', 'Get critical supplies to a clinic in The Hollows before they spoil.', 'Glass vials. Mind the potholes.', 'DELIVERY_FRAGILE', 'MEDICAL_SUPPLIES', 6, 4, 1, 1, 45, 6, 120, 40, 0.03, 0.08, 1, 'fact-trauma', '{"fact-trauma":7}', '{"fact-trauma":-5}'),
('msn-deaddrop', 'PLATFORM_NINE', 'Dead Drop, Platform Nine', 'Leave a drive on a closed subway platform. Do not be seen.', 'Cameras sweep the platform. Time it.', 'DEAD_DROP', 'DATA_PHYSICAL', 1, 5, 2, 1, 45, 9, 220, 70, 0.03, 0.08, 1, 'fact-saints', '{"fact-saints":9,"fact-network":-3}', '{"fact-saints":-5}'),
('msn-contested', 'CONTESTED_BLOCK', 'Contested Block Courier', 'Two crews claim the same street. Your delivery is on it.', 'Talk your way through. They know the uniform.', 'DELIVERY_CONTESTED', 'PACKAGE_MEDIUM', 10, 6, 2, 1, 50, 10, 260, 80, 0.04, 0.1, 1, 'fact-tigers', '{"fact-tigers":9,"fact-circuit":-3}', '{"fact-tigers":-5}'),
('msn-crate', 'UNMARKED_CRATE', 'Unmarked Crate, Sector 7', 'Collect a sealed crate from the docks. No questions asked.', 'Customs patrols the exits. Find the gap.', 'DELIVERY_COVERT', 'CONTRABAND', 14, 7, 3, 1, 50, 14, 480, 120, 0.05, 0.12, 3, 'fact-circuit', '{"fact-circuit":10,"fact-tigers":-3,"fact-ncpd":-2}', '{"fact-circuit":-5}'),
('msn-tunnels', 'TUNNEL_HAZMAT', 'Hazmat Recovery, Old Tunnels', 'Retrieve contaminated samples from the abandoned subway.', 'The lockout is still live. So is whatever is in the jars.', 'DELIVERY_HAZMAT', 'BIOLOGICALS', 8, 8, 3, 1, 70, 16, 650, 160, 0.05, 0.12, 4, 'fact-trauma', '{"fact-trauma":10}', '{"fact-trauma":-5}');

-- completion_conditions holds what each step needs: a destination, a target, or a skill check
INSERT OR IGNORE INTO mission_objectives
    (id, mission_definition_id, sequence_order, objective_type, title, description, completion_conditions) VALUES
('obj-noodles-1', 'msn-noodles', 1, 'INTERACT', 'Pick up the order at Wong''s', 'Eleven bowls, still steaming.', '{"target":"order"}'),
('obj-noodles-2', 'msn-noodles', 2, 'REACH_LOCATION', 'Ride to the server farm', 'Three kilometres, all traffic.', '{"destination":"server_farm"}'),
('obj-noodles-3', 'msn-noodles', 3, 'INTERACT', 'Hand over the noodles', 'The shift lead is waiting at the loading door.', '{"target":"shift_lead"}'),

('obj-signature-1', 'msn-signature', 1, 'INTERACT', 'Collect the contract', 'Sealed envelope, front desk.', '{"target":"contract"}'),
('obj-signature-2', 'msn-signature', 2, 'REACH_LOCATION', 'Ride to Meridian Tower', 'Couriers use the side entrance.', '{"destination":"meridian_tower"}'),
('obj-signature-3', 'msn-signature', 3, 'SKILL_CHECK', 'Pick out the real recipient', 'Two people claim to be the name on the envelope.', '{"skill":"OBSERVATION","difficulty":3}'),
('obj-signature-4', 'msn-signature', 4, 'INTERACT', 'Get the signature', 'Ink, not a thumbprint.', '{"target":"recipient"}'),

('obj-clinic-1', 'msn-clinic', 1, 'INTERACT', 'Pick up the medical supplies', 'Glass vials in a foam case.', '{"target":"supplies"}'),
('obj-clinic-2', 'msn-clinic', 2, 'SKILL_CHECK', 'Keep the vials steady', 'The road into The Hollows is mostly holes.', '{"skill":"DRIVING","difficulty":4}'),
('obj-clinic-3', 'msn-clinic', 3, 'REACH_LOCATION', 'Reach Hollows Clinic', 'Green cross, no sign.', '{"destination":"hollows_clinic"}'),
('obj-clinic-4', 'msn-clinic', 4, 'INTERACT', 'Deliver to the clinic', 'The nurse checks every vial.', '{"target":"nurse"}'),

('obj-deaddrop-1', 'msn-deaddrop', 1, 'INTERACT', 'Collect the drive', 'It is taped under a bench.', '{"target":"drive"}'),
('obj-deaddrop-2', 'msn-deaddrop', 2, 'REACH_LOCATION', 'Get to Platform Nine', 'The gate has been open for years.', '{"destination":"platform_nine"}'),
('obj-deaddrop-3', 'msn-deaddrop', 3, 'SKILL_CHECK', 'Slip past the cameras', 'They sweep every twelve seconds.', '{"skill":"STEALTH","difficulty":5}'),
('obj-deaddrop-4', 'msn-deaddrop', 4, 'INTERACT', 'Leave the drive', 'Third locker. Walk away.', '{"target":"locker"}'),

('obj-contested-1', 'msn-contested', 1, 'INTERACT', 'Pick up the parcel', 'Heavier than the label says.', '{"target":"parcel"}'),
('obj-contested-2', 'msn-contested', 2, 'SKILL_CHECK', 'Talk past the lookouts', 'They want to know whose side you are on.', '{"skill":"STREETWISE","difficulty":5}'),
('obj-contested-3', 'msn-contested', 3, 'REACH_LOCATION', 'Reach the corner shop', 'Keep to the middle of the road.', '{"destination":"corner_shop"}'),
('obj-contested-4', 'msn-contested', 4, 'INTERACT', 'Deliver the parcel', 'The owner has the shutters half down.', '{"target":"shop_owner"}'),

('obj-crate-1', 'msn-crate', 1, 'REACH_LOCATION', 'Get to the Sector 7 docks', 'Pier four, no lights.', '{"destination":"sector_7_docks"}'),
('obj-crate-2', 'msn-crate', 2, 'INTERACT', 'Load the crate', 'Do not shake it.', '{"target":"crate"}'),
('obj-crate-3', 'msn-crate', 3, 'SKILL_CHECK', 'Avoid the customs patrol', 'Two officers and a drone.', '{"skill":"STEALTH","difficulty":6}'),
('obj-crate-4', 'msn-crate', 4, 'SKILL_CHECK', 'Lose the tail', 'That van has been behind you since the pier.', '{"skill":"DRIVING","difficulty":6}'),
('obj-crate-5', 'msn-crate', 5, 'INTERACT', 'Hand over the crate', 'Cash is already moving.', '{"target":"buyer"}'),

('obj-tunnels-1', 'msn-tunnels', 1, 'REACH_LOCATION', 'Enter the old tunnels', 'Service stairs behind the pump house.', '{"destination":"old_tunnels"}'),
('obj-tunnels-2', 'msn-tunnels', 2, 'SKILL_CHECK', 'Bypass the lockout', 'Quarantine doors on forty-year-old firmware.', '{"skill":"HACKING","difficulty":6}'),
('obj-tunnels-3', 'msn-tunnels', 3, 'INTERACT', 'Secure the samples', 'Count the jars twice.', '{"target":"samples"}'),
('obj-tunnels-4', 'msn-tunnels', 4, 'SKILL_CHECK', 'Watch for leaks on the way out', 'One seal looks wrong.', '{"skill":"OBSERVATION","difficulty":6}'),
('obj-tunnels-5', 'msn-tunnels', 5, 'INTERACT', 'Deliver to containment', 'They take the case with tongs.', '{"target":"containment"}');

-- ############################################################
-- DISTRICTS, FACTION WORK AND OPENING WARS
-- ############################################################

INSERT OR IGNORE INTO regions (id, code, name, description, region_type, controlling_faction_id) VALUES
('reg-hollows', 'HOLLOWS', 'The Hollows', 'Half the lights work. The clinic is the only door that is always open.', 'SLUM', 'fact-union'),
('reg-docks', 'SECTOR_7_DOCKS', 'Sector 7 Docks', 'Cranes, containers and customs officers who look the other way.', 'INDUSTRIAL', 'fact-circuit'),
('reg-meridian', 'MERIDIAN_HEIGHTS', 'Meridian Heights', 'Glass towers with a separate entrance for couriers.', 'CORPORATE_ZONE', 'fact-omni'),
('reg-chrome', 'CHROME_ROW', 'Chrome Row', 'Six blocks of body shops. Tiger stripes on every shutter.', 'COMMERCIAL', 'fact-tigers'),
('reg-tunnels', 'OLD_TUNNELS', 'Old Tunnels', 'The subway closed. The people in it did not leave.', 'UNDERGROUND', NULL),
('reg-dispatch', 'DISPATCH_YARDS', 'Dispatch Yards', 'Where every route in the city starts, and most arguments about pay.', 'INDUSTRIAL', 'fact-omni'),
('reg-neon', 'NEON_MILE', 'Neon Mile', 'Bars, arcades and a lookout on every corner.', 'COMMERCIAL', 'fact-tigers'),
('reg-civic', 'CIVIC_CENTRE', 'Civic Centre', 'Courts, precincts and the last public park.', 'GOVERNMENT', 'fact-ncpd'),
('reg-relay', 'RELAY_HILL', 'Relay Hill', 'Antennas on every roof. Phones work best here, and so do listeners.', 'URBAN', 'fact-network'),
('reg-chapel', 'CHAPEL_GREEN', 'Chapel Green', 'Quiet streets around a very bright church.', 'RESIDENTIAL', 'fact-ascend'),
('reg-stitch', 'STITCH_ALLEY', 'Stitch Alley', 'Surgeons without licences. Good hands, bad lighting.', 'SLUM', 'fact-collective');

-- ============================================
-- FACTION WORK
-- ============================================

-- Jobs a faction only gives to people it trusts
INSERT OR IGNORE INTO mission_definitions
    (id, code, name, description, briefing_text, mission_type, cargo_type, cargo_weight_kg, difficulty_rating, tier_requirement, is_repeatable, time_limit_minutes, distance_km, base_pay, xp_reward, rating_reward, failure_rating_penalty, damage_penalty_per_percent, source_faction_id, required_reputation, reputation_rewards, failure_reputation_penalty) VALUES
('msn-strike', 'STRIKE_FUND', 'The Strike Fund', 'Union dues in cash. Omnideliver would love to know the route.', 'Do not log this one in the app.', 'DELIVERY_COVERT', 'DOCUMENT', 3, 5, 1, 1, 45, 7, 210, 60, 0.03, 0.08, 1, 'fact-union', '{"fact-union":20}', '{"fact-union":9,"fact-omni":-3}', '{"fact-union":-6}'),
('msn-boardroom', 'BOARDROOM_EXPRESS', 'Boardroom Express', 'Quarterly figures, on paper, before the market opens.', 'Smile at reception. They are scoring you.', 'DELIVERY_EXPRESS', 'DOCUMENT', 2, 5, 1, 1, 35, 6, 230, 60, 0.04, 0.1, 1, 'fact-omni', '{"fact-omni":20}', '{"fact-omni":9,"fact-union":-3}', '{"fact-omni":-6}'),
('msn-organ', 'COLD_CHAIN', 'Cold Chain', 'One heart, on ice, and someone waiting for it.', 'Ninety minutes on the clock. Forty of them are gone.', 'DELIVERY_FRAGILE', 'ORGAN_TRANSPORT', 5, 6, 1, 1, 40, 8, 260, 70, 0.04, 0.1, 2, 'fact-trauma', '{"fact-trauma":20}', '{"fact-trauma":9}', '{"fact-trauma":-6}');

INSERT OR IGNORE INTO mission_objectives
    (id, mission_definition_id, sequence_order, objective_type, title, description, completion_conditions) VALUES
('obj-strike-1', 'msn-strike', 1, 'INTERACT', 'Collect the cash box', 'It is inside a birthday cake box.', '{"target":"cash_box"}'),
('obj-strike-2', 'msn-strike', 2, 'SKILL_CHECK', 'Spot the company tail', 'Someone from HR is on a scooter.', '{"skill":"OBSERVATION","difficulty":5}'),
('obj-strike-3', 'msn-strike', 3, 'REACH_LOCATION', 'Ride to the union hall', 'Back door. Knock twice.', '{"destination":"union_hall"}'),
('obj-strike-4', 'msn-strike', 4, 'INTERACT', 'Hand over the box', 'They count it in front of you.', '{"target":"treasurer"}'),

('obj-boardroom-1', 'msn-boardroom', 1, 'INTERACT', 'Collect the folder', 'Numbered copy, one of three.', '{"target":"folder"}'),
('obj-boardroom-2', 'msn-boardroom', 2, 'SKILL_CHECK', 'Beat the morning traffic', 'Every light is red and every lane is yours.', '{"skill":"DRIVING","difficulty":5}'),
('obj-boardroom-3', 'msn-boardroom', 3, 'REACH_LOCATION', 'Reach the executive lobby', 'Floor eighty. Wipe your boots.', '{"destination":"executive_lobby"}'),
('obj-boardroom-4', 'msn-boardroom', 4, 'INTERACT', 'Deliver to the assistant', 'They do not look up.', '{"target":"assistant"}'),

('obj-organ-1', 'msn-organ', 1, 'INTERACT', 'Collect the cooler', 'The seal must stay green.', '{"target":"cooler"}'),
('obj-organ-2', 'msn-organ', 2, 'SKILL_CHECK', 'Cut through the closed road', 'Cones are advice.', '{"skill":"DRIVING","difficulty":6}'),
('obj-organ-3', 'msn-organ', 3, 'REACH_LOCATION', 'Reach the surgical bay', 'They are holding the lift.', '{"destination":"surgical_bay"}'),
('obj-organ-4', 'msn-organ', 4, 'INTERACT', 'Hand it to the surgeon', 'Still green.', '{"target":"surgeon"}');

-- ============================================
-- OPENING WARS
-- ============================================
-- Later ones are started by the API (src/api/faction/wars.ts).

INSERT OR IGNORE INTO faction_wars (id, attacker_faction_id, defender_faction_id, status, name, briefing, started_at, last_tick_at, ends_at) VALUES
('war-dispatch', 'fact-union', 'fact-omni', 'ACTIVE', 'The Dispatch War', 'The Union wants the yards where every route begins. Omnideliver calls it a scheduling issue.',
    strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+7 days')),
('war-chrome', 'fact-tigers', 'fact-circuit', 'ACTIVE', 'Chrome Against Shadow', 'The Tigers want the docks. The Circuit wants the Tigers to stop asking.',
    strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+7 days'));

INSERT OR IGNORE INTO war_objectives (id, war_id, sequence_order, region_id) VALUES
('war-dispatch-1', 'war-dispatch', 1, 'reg-dispatch'),
('war-dispatch-2', 'war-dispatch', 2, 'reg-hollows'),
('war-dispatch-3', 'war-dispatch', 3, 'reg-meridian'),
('war-chrome-1', 'war-chrome', 1, 'reg-docks'),
('war-chrome-2', 'war-chrome', 2, 'reg-neon'),
('war-chrome-3', 'war-chrome', 3, 'reg-tunnels');

-- ############################################################
-- FIGHTS
-- ############################################################

-- A character can only be in one fight at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_combat_instances_one_open
    ON combat_instances(character_id) WHERE ended_at IS NULL;

INSERT OR IGNORE INTO item_definitions (id, code, name, description, item_type, rarity, weight_kg, base_price, max_stack_size, is_equippable, equipment_slot, is_consumable, use_effects) VALUES
('item-medpatch', 'MEDPATCH', 'Medpatch', 'Peel, stick, stop bleeding. Restores 30 health.', 'CONSUMABLE', 'COMMON', 0.1, 40, 5, 0, NULL, 1, '{"healing":30}'),
('item-monoblade', 'MONOBLADE', 'Monoblade', 'One molecule wide, and it wants you to know.', 'WEAPON', 'UNCOMMON', 0.6, 320, 1, 1, 'WEAPON_MELEE', 0, NULL),
('item-kestrel', 'KESTREL_9', 'Kestrel 9', 'A sidearm with the serial number filed off by a professional.', 'WEAPON', 'UNCOMMON', 0.9, 380, 1, 1, 'WEAPON_PRIMARY', 0, NULL),
('item-courier-vest', 'COURIER_VEST', 'Plated Courier Vest', 'Reflective strips on the outside, ceramic on the inside.', 'ARMOR', 'UNCOMMON', 3.2, 450, 1, 1, 'TORSO', 0, NULL);

-- Damage is 2d6 plus base_damage_flat (src/game/combat/engine.ts)
INSERT OR IGNORE INTO weapon_definitions (id, item_id, weapon_class, damage_type, is_melee, is_ranged, base_damage_dice, base_damage_flat, accuracy_modifier, range_short_m) VALUES
('weapon-monoblade', 'item-monoblade', 'MELEE_BLADE', 'KINETIC', 1, 0, '2d6', 9, 1, NULL),
('weapon-kestrel', 'item-kestrel', 'PISTOL', 'KINETIC', 0, 1, '2d6', 6, 1, 4);

INSERT OR IGNORE INTO armor_definitions (id, item_id, armor_value, agility_penalty) VALUES
('armor-courier-vest', 'item-courier-vest', 2, 0);

-- STREET fights are listed on the Combat page and need the tier in difficulty_rating.
-- MISSION fights start from a mission step. Enemy types are in src/game/combat/enemies.ts,
-- and item_drops gives each item's chance in percent.
INSERT OR IGNORE INTO combat_encounters (id, name, description, encounter_type, difficulty_rating, enemy_spawn_groups, xp_reward, cred_reward, item_drops, retreat_possible) VALUES
('enc-toll', 'The Toll Booth', 'Two locals charge couriers for using the pavement. You are not paying.', 'STREET', 1,
    '[{"type":"THUG","count":1},{"type":"LOOKOUT","count":1}]', 15, 35, '[{"item":"item-medpatch","chance":50}]', 1),
('enc-strays', 'Strays', 'Security drones whose company folded. Nobody told the drones.', 'STREET', 1,
    '[{"type":"DRONE","count":2}]', 20, 45, '[{"item":"item-medpatch","chance":35}]', 1),
('enc-stripes', 'Stripes on Chrome Row', 'The Tigers want to see what your bike is worth in parts.', 'STREET', 2,
    '[{"type":"TIGER","count":2},{"type":"GUNNER","count":1}]', 45, 110, '[{"item":"item-monoblade","chance":20},{"item":"item-medpatch","chance":50}]', 1),
('enc-repo', 'Final Notice', 'Repo agents, here about somebody else''s kidneys. They are not fussy.', 'STREET', 3,
    '[{"type":"REPO","count":2},{"type":"DRONE","count":1}]', 80, 200, '[{"item":"item-kestrel","chance":20},{"item":"item-courier-vest","chance":20}]', 1),
('enc-collector', 'The Collector', 'Keeps one item from every courier. The door locks behind you.', 'STREET', 4,
    '[{"type":"COLLECTOR","count":1},{"type":"GUNNER","count":2}]', 160, 450, '[{"item":"item-courier-vest","chance":40},{"item":"item-monoblade","chance":40},{"item":"item-medpatch","chance":100}]', 0),
('enc-ambush', 'Ambush at the Underpass', 'Someone sold them your route.', 'MISSION', 1,
    '[{"type":"THUG","count":2}]', 10, 0, '[{"item":"item-medpatch","chance":50}]', 1),
('enc-checkpoint', 'Tiger Checkpoint', 'Striped barriers across both lanes.', 'MISSION', 2,
    '[{"type":"TIGER","count":1},{"type":"GUNNER","count":1},{"type":"LOOKOUT","count":1}]', 20, 0, '[{"item":"item-medpatch","chance":50}]', 1);

-- Jobs with a fight on the way
INSERT OR IGNORE INTO mission_definitions
    (id, code, name, description, briefing_text, mission_type, cargo_type, cargo_weight_kg, difficulty_rating, tier_requirement, is_repeatable, time_limit_minutes, distance_km, base_pay, xp_reward, rating_reward, failure_rating_penalty, damage_penalty_per_percent, source_faction_id, reputation_rewards, failure_reputation_penalty) VALUES
('msn-underpass', 'UNDERPASS_RUN', 'The Underpass Run', 'Three couriers took this route last week. Two came back.', 'Keep the baton charged.', 'DELIVERY_CONTESTED', 'PACKAGE_MEDIUM', 8, 4, 1, 1, 45, 6, 170, 50, 0.03, 0.08, 1, 'fact-union', '{"fact-union":7}', '{"fact-union":-5}'),
('msn-checkpoint', 'PARTS_RUN', 'Parts for the Body Shop', 'Chrome for a rival shop, straight through Tiger territory.', 'They will ask what is in the case. Do not say chrome.', 'DELIVERY_CONTESTED', 'PACKAGE_MEDIUM', 12, 6, 2, 1, 50, 9, 340, 95, 0.04, 0.1, 1, 'fact-circuit', '{"fact-circuit":9,"fact-tigers":-4}', '{"fact-circuit":-5}');

INSERT OR IGNORE INTO mission_objectives
    (id, mission_definition_id, sequence_order, objective_type, title, description, completion_conditions) VALUES
('obj-underpass-1', 'msn-underpass', 1, 'INTERACT', 'Collect the package', 'The clerk wishes you luck and means it.', '{"target":"package"}'),
('obj-underpass-2', 'msn-underpass', 2, 'REACH_LOCATION', 'Enter the underpass', 'The lights go out in order.', '{"destination":"underpass"}'),
('obj-underpass-3', 'msn-underpass', 3, 'COMBAT', 'Fight your way through', 'Two shapes step off the wall.', '{"encounter":"enc-ambush"}'),
('obj-underpass-4', 'msn-underpass', 4, 'INTERACT', 'Deliver the package', 'They look surprised to see you.', '{"target":"customer"}'),

('obj-checkpoint-1', 'msn-checkpoint', 1, 'INTERACT', 'Pick up the case', 'It hums a little.', '{"target":"case"}'),
('obj-checkpoint-2', 'msn-checkpoint', 2, 'SKILL_CHECK', 'Find a quiet way in', 'Every quiet street has someone watching it.', '{"skill":"STREETWISE","difficulty":5}'),
('obj-checkpoint-3', 'msn-checkpoint', 3, 'COMBAT', 'Break the checkpoint', 'They asked. You said chrome.', '{"encounter":"enc-checkpoint"}'),
('obj-checkpoint-4', 'msn-checkpoint', 4, 'INTERACT', 'Deliver to the body shop', 'The surgeon counts the parts out loud.', '{"target":"surgeon"}');

-- ############################################################
-- SHOPS
-- ############################################################

-- One row per character, shop and day (UTC): the haggle and what was bought.
CREATE TABLE IF NOT EXISTS vendor_visits (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    vendor_id TEXT NOT NULL REFERENCES vendor_inventories(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    haggle_change REAL, -- NULL until tried; -0.1 means 10% better prices today
    bought TEXT NOT NULL DEFAULT '{}', -- JSON {item id: quantity}
    PRIMARY KEY (character_id, vendor_id, day)
);

CREATE INDEX IF NOT EXISTS idx_financial_transactions_character_time
    ON financial_transactions(character_id, occurred_at);

INSERT OR IGNORE INTO item_definitions (id, code, name, description, item_type, rarity, weight_kg, base_price, max_stack_size, is_equippable, equipment_slot, is_consumable, use_effects, required_tier, is_illegal) VALUES
('item-stim', 'TRAUMA_STIM', 'Trauma Stim', 'Restores 60 health and an unhelpful amount of confidence.', 'CONSUMABLE', 'UNCOMMON', 0.2, 95, 3, 0, NULL, 1, '{"healing":60}', 1, 0),
('item-trauma-kit', 'TRAUMA_KIT', 'Trauma Kit', 'Everything the ambulance would use, without the invoice. Restores 100 health.', 'CONSUMABLE', 'RARE', 0.9, 190, 2, 0, NULL, 1, '{"healing":100}', 2, 0),
('item-heavy-baton', 'HEAVY_BATON', 'Heavy Baton', 'Dispatch issue, with the safety limiter filed down.', 'WEAPON', 'COMMON', 1.1, 160, 1, 1, 'WEAPON_MELEE', 0, NULL, 1, 0),
('item-nailer', 'NAILER', 'Nailer', 'A construction tool. That is what the receipt says.', 'WEAPON', 'COMMON', 1.8, 180, 1, 1, 'WEAPON_PRIMARY', 0, NULL, 1, 0),
('item-ripper', 'RIPPER', 'Ripper', 'A cleaver with a motor and no off switch.', 'WEAPON', 'RARE', 2.4, 900, 1, 1, 'WEAPON_MELEE', 0, NULL, 3, 0),
('item-longshot', 'LONGSHOT', 'Longshot', 'For problems across the street.', 'WEAPON', 'RARE', 3.1, 980, 1, 1, 'WEAPON_PRIMARY', 0, NULL, 3, 0),
('item-widow', 'WIDOWMAKER', 'Widowmaker', 'Banned in every district that has a police station.', 'WEAPON', 'EPIC', 1.9, 1700, 1, 1, 'WEAPON_MELEE', 0, NULL, 3, 1),
('item-padded-jacket', 'PADDED_JACKET', 'Padded Jacket', 'Rated for winter, road rash and small opinions.', 'ARMOR', 'COMMON', 1.9, 170, 1, 1, 'TORSO', 0, NULL, 1, 0),
('item-helmet', 'COURIER_HELMET', 'Courier Helmet', 'The union fought for these. Wear yours.', 'ARMOR', 'COMMON', 1.2, 210, 1, 1, 'HEAD', 0, NULL, 1, 0),
('item-riot-vest', 'RIOT_VEST', 'Riot Vest', 'Fell off the back of a riot. Heavy.', 'ARMOR', 'RARE', 6.5, 1250, 1, 1, 'TORSO', 0, NULL, 3, 0);

INSERT OR IGNORE INTO weapon_definitions (id, item_id, weapon_class, damage_type, is_melee, is_ranged, base_damage_dice, base_damage_flat, accuracy_modifier, range_short_m) VALUES
('weapon-heavy-baton', 'item-heavy-baton', 'MELEE_BLUNT', 'KINETIC', 1, 0, '2d6', 8, 0, NULL),
('weapon-nailer', 'item-nailer', 'PISTOL', 'KINETIC', 0, 1, '2d6', 6, 0, 3),
('weapon-ripper', 'item-ripper', 'MELEE_BLADE', 'KINETIC', 1, 0, '2d6', 13, 0, NULL),
('weapon-longshot', 'item-longshot', 'SNIPER', 'KINETIC', 0, 1, '2d6', 8, 1, 6),
('weapon-widow', 'item-widow', 'MELEE_BLADE', 'KINETIC', 1, 0, '2d6', 14, 2, NULL);

INSERT OR IGNORE INTO armor_definitions (id, item_id, armor_value, agility_penalty) VALUES
('armor-padded-jacket', 'item-padded-jacket', 1, 0),
('armor-helmet', 'item-helmet', 1, 0),
('armor-riot-vest', 'item-riot-vest', 4, 1);

INSERT OR IGNORE INTO locations (id, code, name, description, region_id, location_type) VALUES
('loc-nightlight', 'NIGHTLIGHT', 'Nightlight Pharmacy', 'Open all night. The union pays the electricity.', 'reg-hollows', 'CLINIC'),
('loc-surplus', 'DISPATCH_SURPLUS', 'Dispatch Surplus', 'Returned, refused and never collected. All sales final.', 'reg-dispatch', 'SHOP_GENERAL'),
('loc-stripes', 'STRIPE_AND_SONS', 'Stripe & Sons', 'A weapons counter behind a tattoo parlour, or the other way round.', 'reg-chrome', 'SHOP_WEAPONS'),
('loc-outfitters', 'HEIGHTS_OUTFITTERS', 'Heights Outfitters', 'Protective wear for people who expect to be resented.', 'reg-meridian', 'SHOP_GENERAL'),
('loc-crate', 'QUIET_CRATE', 'The Quiet Crate', 'Container 7-114. Knock, then stop knocking.', 'reg-docks', 'BLACK_MARKET');

INSERT OR IGNORE INTO npc_definitions (id, code, name, description, npc_type, occupation) VALUES
('npc-ambrose', 'AMBROSE', 'Ambrose Quill', 'Counts pills by ear.', 'VENDOR', 'Pharmacist'),
('npc-dot', 'DOT', 'Dot Ferreira', 'Knows what was in every parcel. Never says.', 'VENDOR', 'Clerk'),
('npc-old-stripe', 'OLD_STRIPE', 'Old Stripe', 'There are no sons.', 'VENDOR', 'Gunsmith'),
('npc-vane', 'VANE', 'Celeste Vane', 'Measures you before you speak.', 'VENDOR', 'Outfitter'),
('npc-seven', 'SEVEN', 'Seven', 'Was a customs officer. Still inspects things.', 'VENDOR', 'Broker');

-- base_inventory: always sold. rotating_inventory: two of them each day.
-- limited_stock: [{"item", "perDay"}], per character. specialization: item types
-- the shop buys, or * for all. faction_required_id: whose shop it is; standing
-- with them changes prices, and reputation_required is needed to get in.
INSERT OR IGNORE INTO vendor_inventories
    (id, vendor_npc_id, location_id, vendor_type, specialization, base_inventory, rotating_inventory, limited_stock, buy_price_modifier, sell_price_modifier, haggle_difficulty, accepts_contraband, reputation_required, faction_required_id, tier_required) VALUES
('shop-nightlight', 'npc-ambrose', 'loc-nightlight', 'MEDICAL', 'CONSUMABLE',
    '["item-medpatch","item-stim"]', '[]', '[{"item":"item-trauma-kit","perDay":2}]', 1.0, 0.5, 7, 0, -100, 'fact-union', 1),
('shop-surplus', 'npc-dot', 'loc-surplus', 'GENERAL', '*',
    '["item-heavy-baton","item-nailer","item-padded-jacket","item-helmet"]', '[]', '[{"item":"item-medpatch","perDay":2}]', 1.1, 0.4, 6, 0, -100, NULL, 1),
('shop-stripes', 'npc-old-stripe', 'loc-stripes', 'WEAPONS', 'WEAPON',
    '["item-monoblade","item-kestrel"]', '["item-heavy-baton","item-nailer","item-ripper","item-longshot"]', '[]', 1.0, 0.5, 9, 0, -100, 'fact-tigers', 1),
('shop-outfitters', 'npc-vane', 'loc-outfitters', 'ARMOR', 'ARMOR',
    '["item-courier-vest","item-helmet"]', '[]', '[{"item":"item-riot-vest","perDay":1}]', 1.1, 0.5, 9, 0, -100, 'fact-omni', 2),
('shop-crate', 'npc-seven', 'loc-crate', 'BLACK_MARKET', '*',
    '["item-stim","item-trauma-kit"]', '["item-ripper","item-longshot","item-riot-vest","item-kestrel"]', '[{"item":"item-widow","perDay":1}]', 1.05, 0.55, 8, 1, 20, 'fact-circuit', 2);

-- ############################################################
-- TRACKS
-- ############################################################

-- What each track and specialization adds to skill checks: {skill code: bonus}
UPDATE tracks SET skill_bonuses = '{"DRIVING":2}' WHERE id = 'track-vector';
UPDATE tracks SET skill_bonuses = '{"MELEE":1,"FIREARMS":1}' WHERE id = 'track-sentinel';
UPDATE tracks SET skill_bonuses = '{"HACKING":2}' WHERE id = 'track-netweaver';
UPDATE tracks SET skill_bonuses = '{"STREETWISE":2}' WHERE id = 'track-interface';
UPDATE tracks SET skill_bonuses = '{"DRIVING":1,"HACKING":1}' WHERE id = 'track-machinist';
UPDATE specializations SET skill_bonuses = '{"DRIVING":3}' WHERE id = 'spec-slipstream';
UPDATE specializations SET skill_bonuses = '{"STEALTH":3}' WHERE id = 'spec-parkour';
UPDATE specializations SET skill_bonuses = '{"DRIVING":2,"OBSERVATION":1}' WHERE id = 'spec-pilot';
UPDATE specializations SET skill_bonuses = '{"MELEE":3}' WHERE id = 'spec-bulwark';
UPDATE specializations SET skill_bonuses = '{"OBSERVATION":2,"FIREARMS":1}' WHERE id = 'spec-shepherd';
UPDATE specializations SET skill_bonuses = '{"DRIVING":2,"MELEE":1}' WHERE id = 'spec-hazmat';
UPDATE specializations SET skill_bonuses = '{"STEALTH":2,"HACKING":1}' WHERE id = 'spec-phantom';
UPDATE specializations SET skill_bonuses = '{"HACKING":3}' WHERE id = 'spec-spider';
UPDATE specializations SET skill_bonuses = '{"OBSERVATION":3}' WHERE id = 'spec-oracle';
UPDATE specializations SET skill_bonuses = '{"STREETWISE":3}' WHERE id = 'spec-broker';
UPDATE specializations SET skill_bonuses = '{"STEALTH":2,"STREETWISE":1}' WHERE id = 'spec-mask';
UPDATE specializations SET skill_bonuses = '{"STREETWISE":2,"FIREARMS":1}' WHERE id = 'spec-handler';
UPDATE specializations SET skill_bonuses = '{"HACKING":2,"OBSERVATION":1}' WHERE id = 'spec-swarmlord';
UPDATE specializations SET skill_bonuses = '{"DRIVING":3}' WHERE id = 'spec-centaur';
UPDATE specializations SET skill_bonuses = '{"FIREARMS":2,"HACKING":1}' WHERE id = 'spec-fabricator';

-- ############################################################
-- ACHIEVEMENTS
-- ############################################################

-- The title a character shows. It must come from an achievement they claimed.
CREATE TABLE IF NOT EXISTS character_titles (
    character_id TEXT PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL REFERENCES achievement_definitions(id)
);

-- counter_type is a stat in src/game/achievements.ts
INSERT OR IGNORE INTO achievement_definitions (id, code, name, description, category, counter_type, counter_target, points, xp_reward, credit_reward, title_reward) VALUES
('ach-first-drop', 'FIRST_DROP', 'First Drop', 'Make a delivery.', 'Deliveries', 'DELIVERIES', 1, 5, 10, 25, NULL),
('ach-regular', 'REGULAR', 'A Regular', 'Make 10 deliveries.', 'Deliveries', 'DELIVERIES', 10, 10, 25, 100, NULL),
('ach-road-worn', 'ROAD_WORN', 'Road Worn', 'Make 50 deliveries.', 'Deliveries', 'DELIVERIES', 50, 25, 75, 400, 'Road Worn'),
('ach-grid-legend', 'GRID_LEGEND', 'Legend of the Grid', 'Make 200 deliveries.', 'Deliveries', 'DELIVERIES', 200, 50, 200, 1500, 'Legend of the Grid'),
('ach-clean-run', 'CLEAN_RUN', 'Clean Run', 'Make a perfect delivery.', 'Deliveries', 'PERFECT_DELIVERIES', 1, 5, 10, 25, NULL),
('ach-spotless', 'SPOTLESS', 'Spotless', 'Make 25 perfect deliveries.', 'Deliveries', 'PERFECT_DELIVERIES', 25, 25, 75, 400, 'Spotless'),
('ach-standing', 'STANDING', 'Still Standing', 'Win a fight.', 'Fights', 'FIGHTS_WON', 1, 5, 10, 25, NULL),
('ach-hard-to-move', 'HARD_TO_MOVE', 'Hard to Move', 'Win 10 fights.', 'Fights', 'FIGHTS_WON', 10, 15, 40, 150, NULL),
('ach-street-proof', 'STREET_PROOF', 'Street Proof', 'Win 50 fights.', 'Fights', 'FIGHTS_WON', 50, 30, 100, 600, 'Street Proof'),
('ach-untouched', 'UNTOUCHED', 'Not a Scratch', 'Win a fight without losing any health.', 'Fights', 'UNTOUCHED_WINS', 1, 10, 25, 75, NULL),
('ach-every-corner', 'EVERY_CORNER', 'Every Corner', 'Win each of the 5 street fights.', 'Fights', 'STREET_FIGHTS_BEATEN', 5, 25, 75, 400, NULL),
('ach-debt-settled', 'DEBT_SETTLED', 'Debt Settled', 'Beat The Collector.', 'Fights', 'COLLECTOR_BEATEN', 1, 25, 75, 400, 'The Uncollected'),
('ach-on-the-books', 'ON_THE_BOOKS', 'On the Books', 'Reach Tier 3.', 'Growth', 'TIER', 3, 10, 25, 100, NULL),
('ach-high-flyer', 'HIGH_FLYER', 'High Flyer', 'Reach Tier 6.', 'Growth', 'TIER', 6, 25, 100, 500, NULL),
('ach-transcendent', 'TRANSCENDENT', 'Beyond the Route', 'Reach Tier 10.', 'Growth', 'TIER', 10, 50, 0, 5000, 'Transcendent'),
('ach-own-lane', 'OWN_LANE', 'Your Own Lane', 'Choose a track.', 'Growth', 'TRACK_CHOSEN', 1, 10, 15, 50, NULL),
('ach-specialist', 'SPECIALIST', 'Good at Something', 'Train a skill to level 5.', 'Growth', 'BEST_SKILL', 5, 15, 50, 200, NULL),
('ach-master', 'MASTER', 'Best There Is', 'Train a skill to level 10.', 'Growth', 'BEST_SKILL', 10, 50, 200, 1500, 'Best There Is'),
('ach-first-thousand', 'FIRST_THOUSAND', 'First Thousand', 'Earn ¥1,000 in your career.', 'Money', 'EARNED', 1000, 5, 10, 50, NULL),
('ach-comfortable', 'COMFORTABLE', 'Almost Comfortable', 'Earn ¥10,000 in your career.', 'Money', 'EARNED', 10000, 15, 40, 250, NULL),
('ach-six-figures', 'SIX_FIGURES', 'Six Figures', 'Earn ¥100,000 in your career.', 'Money', 'EARNED', 100000, 40, 150, 2000, 'Six Figures'),
('ach-every-counter', 'EVERY_COUNTER', 'Known at Every Counter', 'Buy something in each of the 5 shops.', 'Money', 'SHOPS_USED', 5, 20, 50, 250, NULL),
('ach-good-word', 'GOOD_WORD', 'A Good Word', 'Talk a shopkeeper into a better price.', 'Money', 'HAGGLES_WON', 1, 5, 10, 25, NULL),
('ach-silver-tongue', 'SILVER_TONGUE', 'Silver Tongue', 'Get a better price 10 times.', 'Money', 'HAGGLES_WON', 10, 20, 50, 300, 'Silver Tongue'),
('ach-a-friend', 'A_FRIEND', 'A Friend in the City', 'Reach 20 standing with a faction.', 'City', 'BEST_STANDING', 20, 10, 20, 75, NULL),
('ach-revered', 'REVERED', 'One of Theirs', 'Reach 90 standing with a faction.', 'City', 'BEST_STANDING', 90, 40, 150, 1000, 'One of Theirs'),
('ach-picked-a-side', 'PICKED_A_SIDE', 'Picked a Side', 'Score 100 points in faction wars.', 'City', 'WAR_POINTS', 100, 10, 25, 100, NULL),
('ach-war-hero', 'WAR_HERO', 'Wartime Courier', 'Score 1,000 points in faction wars.', 'City', 'WAR_POINTS', 1000, 30, 100, 600, 'Wartime Courier');

-- ############################################################
-- PEOPLE AND STORIES
-- ############################################################

-- What people say and which stories they have is in src/game/story/. These
-- tables hold what happened between them and each courier.

-- One conversation per person. node is where it stands, or NULL when nobody is
-- talking; lines is what was said last. turn and claim keep two requests from
-- answering the same line.
CREATE TABLE IF NOT EXISTS character_people (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    person TEXT NOT NULL,
    standing INTEGER NOT NULL DEFAULT 0,
    times_talked INTEGER NOT NULL DEFAULT 0,
    last_talked_on TEXT,
    node TEXT,
    lines TEXT NOT NULL DEFAULT '[]', -- JSON
    turn INTEGER NOT NULL DEFAULT 0,
    claim TEXT,
    PRIMARY KEY (character_id, person)
);

-- What a courier did or heard. set_on is the day, for what can be done once a day.
CREATE TABLE IF NOT EXISTS character_flags (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    flag TEXT NOT NULL,
    set_on TEXT NOT NULL DEFAULT (date('now')),
    PRIMARY KEY (character_id, flag)
);

-- start_* is what the courier had delivered when the story started
CREATE TABLE IF NOT EXISTS character_stories (
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    story TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DONE', 'FAILED')),
    start_deliveries INTEGER NOT NULL,
    start_perfect INTEGER NOT NULL,
    started_at TEXT NOT NULL DEFAULT (datetime('now')),
    ended_at TEXT,
    PRIMARY KEY (character_id, story)
);

INSERT OR IGNORE INTO achievement_definitions (id, code, name, description, category, counter_type, counter_target, points, xp_reward, credit_reward, title_reward) VALUES
('ach-kept-word', 'KEPT_WORD', 'Good for Your Word', 'Finish a story.', 'City', 'STORIES_DONE', 1, 5, 10, 25, NULL),
('ach-known-face', 'KNOWN_FACE', 'A Known Face', 'Finish 4 stories.', 'City', 'STORIES_DONE', 4, 25, 75, 400, 'A Known Face'),
('ach-family', 'FAMILY', 'Chosen Family', 'Reach 81 standing with someone.', 'City', 'CLOSEST_PERSON', 81, 25, 100, 400, NULL);

-- ############################################################
-- CONTRACTS AND LOANS
-- ############################################################

-- The terms are in src/game/contracts.ts and src/game/loans.ts. How far a
-- contract is and what a loan costs today are worked out when asked. claim
-- keeps two requests from settling the same row.
CREATE TABLE IF NOT EXISTS courier_contracts (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    contract TEXT NOT NULL,
    signed_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'DONE', 'BROKEN', 'EXPIRED', 'QUIT')),
    ended_at TEXT,
    credits INTEGER NOT NULL DEFAULT 0, -- what it paid, or cost, in the end
    claim TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_courier_contracts_active
    ON courier_contracts(character_id, contract) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_courier_contracts_character ON courier_contracts(character_id, ended_at);

CREATE TABLE IF NOT EXISTS courier_loans (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    lender TEXT NOT NULL,
    borrowed INTEGER NOT NULL CHECK (borrowed > 0),
    fee INTEGER NOT NULL,
    paid INTEGER NOT NULL DEFAULT 0,
    taken_on TEXT NOT NULL, -- day
    due_on TEXT NOT NULL,   -- day
    asked INTEGER NOT NULL DEFAULT 0, -- BOOLEAN, for more time
    closed_on TEXT,         -- day
    was_late INTEGER NOT NULL DEFAULT 0, -- BOOLEAN
    claim TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_courier_loans_open
    ON courier_loans(character_id, lender) WHERE closed_on IS NULL;

INSERT OR IGNORE INTO enum_transaction_type (value) VALUES ('LOAN'), ('CONTRACT');

-- Not a street fight: it waits for couriers who owe the Tigers
INSERT OR IGNORE INTO combat_encounters (id, name, description, encounter_type, difficulty_rating, enemy_spawn_groups, xp_reward, cred_reward, item_drops, retreat_possible) VALUES
('enc-debt', 'Past Due', 'Two Tigers and a card reader. One of them is there for the card reader.', 'COLLECTION', 1,
    '[{"type":"TIGER","count":1},{"type":"LOOKOUT","count":1}]', 25, 0, '[]', 1);

INSERT OR IGNORE INTO achievement_definitions (id, code, name, description, category, counter_type, counter_target, points, xp_reward, credit_reward, title_reward) VALUES
('ach-signed', 'SIGNED', 'On the Dotted Line', 'Fulfil a contract.', 'Money', 'CONTRACTS_DONE', 1, 5, 10, 25, NULL),
('ach-contracted', 'CONTRACTED', 'Reliable', 'Fulfil 10 contracts.', 'Money', 'CONTRACTS_DONE', 10, 25, 100, 500, 'The Reliable'),
('ach-paid-back', 'PAID_BACK', 'Paid Back', 'Pay back a loan on time.', 'Money', 'LOANS_REPAID', 1, 5, 10, 25, NULL),
('ach-good-for-it', 'GOOD_FOR_IT', 'Good for It', 'Pay back 5 loans on time.', 'Money', 'LOANS_REPAID', 5, 20, 50, 250, 'Good for It');

-- ############################################################
-- DRONES
-- ############################################################

-- Models, prices and errands are in src/game/drones.ts. claim keeps two
-- requests from paying for the same thing twice.
CREATE TABLE IF NOT EXISTS courier_drones (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    model TEXT NOT NULL,
    name TEXT NOT NULL,
    condition INTEGER NOT NULL DEFAULT 100 CHECK (condition BETWEEN 0 AND 100),
    following INTEGER NOT NULL DEFAULT 0, -- BOOLEAN
    bought_at TEXT NOT NULL,
    sold_at TEXT,
    claim TEXT
);
CREATE INDEX IF NOT EXISTS idx_courier_drones_character ON courier_drones(character_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_courier_drones_following ON courier_drones(character_id) WHERE following = 1;

CREATE TABLE IF NOT EXISTS courier_errands (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    drone_id TEXT NOT NULL REFERENCES courier_drones(id) ON DELETE CASCADE,
    errand TEXT NOT NULL,
    day TEXT NOT NULL, -- it left
    left_at TEXT NOT NULL,
    back_at TEXT NOT NULL,
    credits INTEGER NOT NULL, -- decided when it left
    damage INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'OUT' CHECK (status IN ('OUT', 'DONE', 'RECALLED')),
    claim TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_courier_errands_out ON courier_errands(drone_id) WHERE status = 'OUT';
CREATE UNIQUE INDEX IF NOT EXISTS idx_courier_errands_daily ON courier_errands(character_id, day, errand) WHERE errand <> 'STREET';
CREATE INDEX IF NOT EXISTS idx_courier_errands_character ON courier_errands(character_id, status);

INSERT OR IGNORE INTO enum_transaction_type (value) VALUES ('DRONE');

INSERT OR IGNORE INTO achievement_definitions (id, code, name, description, category, counter_type, counter_target, points, xp_reward, credit_reward, title_reward) VALUES
('ach-first-flight', 'FIRST_FLIGHT', 'First Flight', 'Collect from a drone errand.', 'Drones', 'ERRANDS_DONE', 1, 5, 10, 25, NULL),
('ach-air-traffic', 'AIR_TRAFFIC', 'Air Traffic', 'Collect from 25 drone errands.', 'Drones', 'ERRANDS_DONE', 25, 20, 75, 300, 'The Falconer'),
('ach-flock', 'FLOCK', 'Flock', 'Keep 3 drones at once.', 'Drones', 'DRONES_OWNED', 3, 15, 50, 200, NULL);

-- ############################################################
-- DAILY JOBS, WEATHER AND ACCOUNT SETTINGS
-- ############################################################

-- Daily jobs are rows in mission_definitions with is_procedural = 1. They are
-- made from src/game/jobs.ts when somebody first asks for them.
CREATE INDEX IF NOT EXISTS idx_char_missions_definition ON character_missions(mission_definition_id, character_id);

CREATE TABLE IF NOT EXISTS account_settings (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    settings TEXT NOT NULL DEFAULT '{}', -- JSON, see src/api/settings
    signed_out_at INTEGER, -- refresh tokens from before this second are refused
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO achievement_definitions (id, code, name, description, category, counter_type, counter_target, points, xp_reward, credit_reward, title_reward) VALUES
('ach-day-labour', 'DAY_LABOUR', 'Day Labour', 'Deliver a daily job.', 'Deliveries', 'DAILY_JOBS', 1, 5, 10, 25, NULL),
('ach-old-faithful', 'OLD_FAITHFUL', 'Old Faithful', 'Deliver 25 daily jobs.', 'Deliveries', 'DAILY_JOBS', 25, 25, 75, 400, 'Old Faithful'),
('ach-neither-rain', 'NEITHER_RAIN', 'Neither Rain', 'Deliver in a storm or in acid rain.', 'Deliveries', 'FOUL_WEATHER', 1, 5, 10, 25, NULL),
('ach-stormcrow', 'STORMCROW', 'Stormcrow', 'Deliver 10 times in a storm or in acid rain.', 'Deliveries', 'FOUL_WEATHER', 10, 25, 75, 400, 'The Stormcrow');

-- What operators did, written by middleware/admin.ts
CREATE TABLE IF NOT EXISTS admin_audit_log (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    resource TEXT,
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    ip_address TEXT,
    auth_method TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created ON admin_audit_log(created_at);
