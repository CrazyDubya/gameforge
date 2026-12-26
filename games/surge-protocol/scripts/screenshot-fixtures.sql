-- Sample game content for scripts/take-screenshots.cjs. LOCAL DATABASE ONLY.
-- Expects the character with handle 'ghost' to exist (the script creates it).

INSERT OR IGNORE INTO item_definitions (id, code, name, description, item_type, rarity, weight_kg, base_price, max_stack_size, is_equippable, equipment_slot, has_durability) VALUES
('shot-i1', 'SHOT_VEST', 'Reinforced Courier Vest', 'Ballistic vest cut for long hours in the saddle.', 'ARMOR', 'UNCOMMON', 3.2, 800, 1, 1, 'TORSO', 1),
('shot-i2', 'SHOT_BLADE', 'Monomolecular Blade', 'Razor-sharp edge cuts through most materials.', 'WEAPON', 'UNCOMMON', 0.6, 250, 1, 1, 'WEAPON_MELEE', 1),
('shot-i3', 'SHOT_MEDKIT', 'Medkit', 'Standard field medical kit.', 'CONSUMABLE', 'COMMON', 0.8, 50, 5, 0, NULL, 0),
('shot-i4', 'SHOT_LOCK', 'Lockpick Set', 'Electronic bypass tools.', 'TOOL', 'RARE', 0.2, 300, 1, 0, NULL, 1),
('shot-i5', 'SHOT_CHIP', 'Encrypted Data Chip', 'Contents unknown. Someone wants it back.', 'DATA', 'EPIC', 0.1, 1200, 1, 0, NULL, 0);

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

INSERT OR REPLACE INTO character_skills (id, character_id, skill_id, current_level)
SELECT 'shot-skill-' || v.column1, c.id, sd.id, v.column2
FROM characters c, (VALUES ('STEALTH', 3), ('DRIVING', 5), ('HACKING', 2), ('STREETWISE', 4)) v
JOIN skill_definitions sd ON sd.code = v.column1
WHERE c.handle = 'ghost';

INSERT OR REPLACE INTO character_reputations (id, character_id, faction_id, current_value, current_tier, is_member, total_gained, total_lost)
SELECT 'shot-rep-' || v.column1, c.id, v.column1, v.column2, v.column3, v.column4, max(v.column2, 0), max(-v.column2, 0)
FROM characters c, (VALUES ('fact-union', 45, 'FRIENDLY', 1), ('fact-trauma', 24, 'FRIENDLY', 0),
  ('fact-saints', 22, 'FRIENDLY', 0),
  ('fact-omni', -12, 'NEUTRAL', 0), ('fact-tigers', -35, 'UNFRIENDLY', 0)) v
WHERE c.handle = 'ghost';

-- Two other couriers, one on each side of the Dispatch War
INSERT OR REPLACE INTO characters (id, player_id, legal_name, handle, current_tier) VALUES
('shot-c1', 'shot', 'Ines Okafor', 'latchkey', 4), ('shot-c2', 'shot', 'Tomas Reyes', 'suit_and_tie', 5);
INSERT OR REPLACE INTO character_reputations (id, character_id, faction_id, current_value, current_tier, is_member) VALUES
('shot-rep-c1', 'shot-c1', 'fact-union', 72, 'ALLIED', 1), ('shot-rep-c2', 'shot-c2', 'fact-omni', 64, 'ALLIED', 0);

-- Rows from older versions of this file
DELETE FROM faction_wars WHERE id IN ('shot-w1', 'shot-w2');
UPDATE faction_wars SET status = 'ACTIVE', winner_faction_id = NULL, attacker_score = 450, defender_score = 620,
  last_tick_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), ends_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+5 days', '+4 hours', '+30 minutes')
WHERE id = 'war-dispatch';
UPDATE war_objectives SET attacker_points = 120, defender_points = 85, captured_by_faction_id = NULL WHERE id = 'war-dispatch-1';
UPDATE war_objectives SET attacker_points = 175, defender_points = 60, captured_by_faction_id = NULL WHERE id = 'war-dispatch-2';
UPDATE war_objectives SET attacker_points = 40, defender_points = 200, captured_by_faction_id = 'fact-omni' WHERE id = 'war-dispatch-3';
INSERT OR REPLACE INTO war_contributions (id, war_id, character_id, faction_id, objective_id, contribution_type, points, created_at)
SELECT 'shot-wc-' || v.column1, 'war-dispatch', v.column2, v.column3, v.column4, v.column5, v.column6,
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now', v.column7)
FROM (VALUES (1, 'shot-c2', 'fact-omni', 'war-dispatch-3', 'SABOTAGE', 40, '-14 minutes'),
  (2, 'shot-c1', 'fact-union', 'war-dispatch-2', 'BLOCKADE', 30, '-41 minutes'),
  (3, 'shot-c2', 'fact-omni', 'war-dispatch-1', 'INTEL', 25, '-3 hours'),
  (4, 'shot-c1', 'fact-union', 'war-dispatch-1', 'MISSION', 30, '-5 hours')) v;

INSERT OR REPLACE INTO faction_wars (id, name, attacker_faction_id, defender_faction_id, status, attacker_score, defender_score,
  winner_faction_id, started_at, ends_at, ended_at) VALUES
('shot-past', 'The Clinic Raids', 'fact-union', 'fact-tigers', 'CONCLUDED', 1040, 715, 'fact-union',
  '2026-01-01T00:00:00Z', '2026-01-08T00:00:00Z', '2026-01-06T00:00:00Z');
INSERT INTO war_contributions (id, war_id, character_id, faction_id, contribution_type, points, created_at)
SELECT 'shot-wc-past', 'shot-past', id, 'fact-union', 'BLOCKADE', 90, '2026-01-05T00:00:00Z' FROM characters WHERE handle = 'ghost';

INSERT INTO algorithm_messages (id, character_id, content, tone)
SELECT 'shot-msg', id, 'Courier. Your route deviated by 4.2% yesterday. Explain, or do not. Both are data.', 'cryptic'
FROM characters WHERE handle = 'ghost';
INSERT INTO algorithm_messages (id, character_id, content, tone, acknowledged, acknowledged_at, response_variant, created_at)
SELECT 'shot-msg-old', id, 'Forty-one deliveries. Efficiency within tolerance. Continue.', 'approving', 1, datetime('now', '-1 day'), 'compliant', datetime('now', '-1 day')
FROM characters WHERE handle = 'ghost';
INSERT INTO algorithm_directives (id, character_id, content, priority)
SELECT 'shot-dir', id, 'Complete one express delivery before the next cycle.', 1
FROM characters WHERE handle = 'ghost';
