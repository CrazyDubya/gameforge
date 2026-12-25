-- Sample game content for scripts/take-screenshots.cjs. LOCAL DATABASE ONLY.
-- Expects the character with handle 'ghost' to exist (the script creates it).

INSERT OR IGNORE INTO mission_definitions (id, code, name, description, mission_type, cargo_type, difficulty_rating, tier_requirement, is_repeatable, time_limit_minutes, base_pay, xp_reward) VALUES
('shot-m1', 'SHOT_CLINIC', 'Medical Run to Hollows Clinic', 'Get critical supplies to a clinic in The Hollows before they spoil.', 'DELIVERY_EXPRESS', 'MEDICAL_URGENT', 5, 2, 1, 45, 350, 120),
('shot-m2', 'SHOT_DOCKS', 'Unmarked Crate, Sector 7', 'Collect a sealed crate from the docks. No questions asked.', 'DELIVERY_COVERT', 'CONTRABAND', 7, 3, 1, 30, 800, 250),
('shot-m3', 'SHOT_BASIC', 'Standard Package Delivery', 'Deliver a package across the district. Simple and straightforward.', 'DELIVERY_STANDARD', 'PACKAGE_SMALL', 2, 1, 1, 30, 50, 15),
('shot-m4', 'SHOT_TUNNEL', 'Hazmat Recovery, Old Tunnels', 'Retrieve contaminated samples from the abandoned subway.', 'DELIVERY_HAZMAT', 'BIOLOGICALS', 9, 3, 1, 60, 1200, 400);

INSERT OR IGNORE INTO item_definitions (id, code, name, description, item_type, rarity, weight_kg, base_price, max_stack_size, is_equippable, equipment_slot, has_durability) VALUES
('shot-i1', 'SHOT_VEST', 'Reinforced Courier Vest', 'Ballistic vest cut for long hours in the saddle.', 'ARMOR', 'UNCOMMON', 3.2, 800, 1, 1, 'TORSO', 1),
('shot-i2', 'SHOT_BLADE', 'Monomolecular Blade', 'Razor-sharp edge cuts through most materials.', 'WEAPON', 'UNCOMMON', 0.6, 250, 1, 1, 'WEAPON_MELEE', 1),
('shot-i3', 'SHOT_MEDKIT', 'Medkit', 'Standard field medical kit.', 'CONSUMABLE', 'COMMON', 0.8, 50, 5, 0, NULL, 0),
('shot-i4', 'SHOT_LOCK', 'Lockpick Set', 'Electronic bypass tools.', 'TOOL', 'RARE', 0.2, 300, 1, 0, NULL, 1),
('shot-i5', 'SHOT_CHIP', 'Encrypted Data Chip', 'Contents unknown. Someone wants it back.', 'DATA', 'EPIC', 0.1, 1200, 1, 0, NULL, 0);

INSERT OR IGNORE INTO skill_definitions (id, code, name, category, governing_attribute_id) VALUES
('shot-s1', 'STEALTH', 'Stealth', 'MOVEMENT', 'attr-agi'),
('shot-s2', 'DRIVING', 'Driving', 'VEHICLE', 'attr-vel'),
('shot-s3', 'HACKING', 'Hacking', 'HACKING', 'attr-int'),
('shot-s4', 'STREETWISE', 'Streetwise', 'SOCIAL', 'attr-pre');

UPDATE characters SET current_tier = 3, current_xp = 420, lifetime_xp = 420, carrier_rating = 3.7,
  rating_visible = 3.7, total_deliveries = 41, current_health = 82, current_humanity = 91
WHERE handle = 'ghost';

INSERT OR REPLACE INTO character_finances (id, character_id, primary_currency_balance, total_earned_career)
SELECT 'shot-fin', id, 2847, 14520 FROM characters WHERE handle = 'ghost';

INSERT INTO character_inventory (id, character_id, item_definition_id, quantity, equipped_slot, current_durability)
SELECT 'shot-inv-' || v.column1, c.id, v.column1, v.column2, v.column3, v.column4
FROM characters c, (VALUES ('shot-i1', 1, 'TORSO', 78), ('shot-i2', 1, 'WEAPON_MELEE', 90),
  ('shot-i3', 3, NULL, NULL), ('shot-i4', 1, NULL, 60), ('shot-i5', 1, NULL, NULL)) v
WHERE c.handle = 'ghost';

INSERT INTO character_skills (id, character_id, skill_id, current_level)
SELECT 'shot-skill-' || v.column1, c.id, sd.id, v.column2
FROM characters c, (VALUES ('STEALTH', 3), ('DRIVING', 5), ('HACKING', 2), ('STREETWISE', 4)) v
JOIN skill_definitions sd ON sd.code = v.column1
WHERE c.handle = 'ghost';

INSERT INTO character_reputations (id, character_id, faction_id, current_value, current_tier, is_member)
SELECT 'shot-rep-' || v.column1, c.id, v.column1, v.column2, v.column3, v.column4
FROM characters c, (VALUES ('fact-union', 45, 'FRIENDLY', 1), ('fact-omni', 10, 'NEUTRAL', 0),
  ('fact-tigers', -35, 'HOSTILE', 0)) v
WHERE c.handle = 'ghost';

INSERT OR IGNORE INTO faction_wars (id, attacker_faction_id, defender_faction_id, status, attacker_score, defender_score) VALUES
('shot-w1', 'fact-tigers', 'fact-circuit', 'ACTIVE', 1250, 980),
('shot-w2', 'fact-union', 'fact-omni', 'ACTIVE', 450, 620);

INSERT INTO algorithm_messages (id, character_id, content, tone)
SELECT 'shot-msg', id, 'Courier. Your route deviated by 4.2% yesterday. Explain, or do not. Both are data.', 'cryptic'
FROM characters WHERE handle = 'ghost';
INSERT INTO algorithm_messages (id, character_id, content, tone, acknowledged, acknowledged_at, response_variant, created_at)
SELECT 'shot-msg-old', id, 'Forty-one deliveries. Efficiency within tolerance. Continue.', 'approving', 1, datetime('now', '-1 day'), 'compliant', datetime('now', '-1 day')
FROM characters WHERE handle = 'ghost';
INSERT INTO algorithm_directives (id, character_id, content, priority)
SELECT 'shot-dir', id, 'Complete one express delivery before the next cycle.', 1
FROM characters WHERE handle = 'ghost';
