-- Sample game content for scripts/take-screenshots.cjs. LOCAL DATABASE ONLY.
-- Expects the character with handle 'ghost' to exist (the script creates it).

INSERT OR IGNORE INTO item_definitions (id, code, name, description, item_type, rarity, weight_kg, base_price, max_stack_size, is_equippable, equipment_slot, has_durability) VALUES
('shot-i4', 'SHOT_LOCK', 'Lockpick Set', 'Electronic bypass tools.', 'TOOL', 'RARE', 0.2, 300, 1, 0, NULL, 1),
('shot-i5', 'SHOT_CHIP', 'Encrypted Data Chip', 'Contents unknown. Someone wants it back.', 'DATA', 'EPIC', 0.1, 1200, 1, 0, NULL, 0);

UPDATE characters SET current_tier = 3, current_xp = 420, lifetime_xp = 420, carrier_rating = 3.7,
  rating_visible = 3.7, total_deliveries = 41, current_health = 82, current_humanity = 91
WHERE handle = 'ghost';

INSERT OR REPLACE INTO character_finances (id, character_id, primary_currency_balance, total_earned_career)
SELECT 'shot-fin', id, 2847, 14520 FROM characters WHERE handle = 'ghost';

INSERT INTO character_inventory (id, character_id, item_definition_id, quantity, equipped_slot, current_durability)
SELECT 'shot-inv-' || v.column1, c.id, v.column1, v.column2, v.column3, v.column4
FROM characters c, (VALUES ('item-courier-vest', 1, 'TORSO', NULL), ('item-monoblade', 1, 'WEAPON_MELEE', NULL),
  ('item-medpatch', 3, NULL, NULL), ('item-kestrel', 1, NULL, NULL), ('shot-i4', 1, NULL, 60), ('shot-i5', 1, NULL, NULL)) v
WHERE c.handle = 'ghost';

DELETE FROM character_skills WHERE character_id IN (SELECT id FROM characters WHERE handle = 'ghost');
INSERT OR REPLACE INTO character_skills (id, character_id, skill_id, current_level)
SELECT 'shot-skill-' || v.column1, c.id, sd.id, v.column2
FROM characters c, (VALUES ('DRIVING', 2), ('STREETWISE', 2)) v
JOIN skill_definitions sd ON sd.code = v.column1
WHERE c.handle = 'ghost';

INSERT OR REPLACE INTO character_reputations (id, character_id, faction_id, current_value, current_tier, is_member, total_gained, total_lost)
SELECT 'shot-rep-' || v.column1, c.id, v.column1, v.column2, v.column3, v.column4, max(v.column2, 0), max(-v.column2, 0)
FROM characters c, (VALUES ('fact-union', 45, 'FRIENDLY', 1), ('fact-trauma', 24, 'FRIENDLY', 0),
  ('fact-saints', 22, 'FRIENDLY', 0),
  ('fact-circuit', 31, 'FRIENDLY', 0), ('fact-omni', -12, 'NEUTRAL', 0), ('fact-tigers', -35, 'UNFRIENDLY', 0)) v
WHERE c.handle = 'ghost';

INSERT INTO financial_transactions (id, character_id, occurred_at, transaction_type, amount, is_income, balance_after, description, destination_name, source_name)
SELECT 'shot-tx-' || v.column1, c.id, datetime('now', v.column2), v.column3, v.column4, v.column5, v.column6, v.column7, v.column8, v.column9
FROM characters c, (VALUES (1, '-3 days', 'PURCHASE', 450, 0, 2117, 'Courier Vest', 'Heights Outfitters', NULL),
  (2, '-2 days', 'MEDICAL', 60, 0, 2057, 'Ambulance', NULL, NULL), (3, '-1 day', 'MISSION_REWARD', 35, 1, 2092, 'Won a fight', NULL, NULL),
  (4, '-5 hours', 'SALE', 160, 1, 2252, 'Monoblade', NULL, 'Stripe & Sons')) v
WHERE c.handle = 'ghost';

INSERT INTO combat_instances (id, encounter_id, character_id, started_at, ended_at, status, enemies_defeated, damage_dealt_by_player, damage_taken_by_player, outcome, rounds_elapsed)
SELECT 'shot-fight-' || v.column1, v.column2, c.id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', v.column3), strftime('%Y-%m-%dT%H:%M:%fZ', 'now', v.column3), v.column4, v.column6, v.column7, v.column8, v.column4, v.column5
FROM characters c, (VALUES (1, 'enc-strays', '-11 minutes', 'VICTORY', 4, 2, 37, 18), (2, 'enc-stripes', '-2 hours', 'RETREAT', 3, 1, 29, 44),
  (3, 'enc-toll', '-1 day', 'VICTORY', 5, 2, 48, 23), (4, 'enc-repo', '-2 days', 'DEFEAT', 6, 1, 41, 100)) v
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
UPDATE war_objectives SET attacker_points = 120, defender_points = 85, captured_by_faction_id = NULL, captured_at = NULL WHERE id = 'war-dispatch-1';
UPDATE war_objectives SET attacker_points = 175, defender_points = 60, captured_by_faction_id = NULL, captured_at = NULL WHERE id = 'war-dispatch-2';
UPDATE war_objectives SET attacker_points = 40, defender_points = 200, captured_by_faction_id = 'fact-omni', captured_at = datetime('now', '-14 minutes') WHERE id = 'war-dispatch-3';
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
