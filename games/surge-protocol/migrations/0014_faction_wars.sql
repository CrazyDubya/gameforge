-- Faction wars, districts and faction work
--
-- D1 holds the whole state of a war. faction_wars already had the scores; this
-- adds what is being fought over and who did what.

-- The API writes this tier; the lookup table did not have it
INSERT OR IGNORE INTO enum_reputation_tier (value) VALUES ('ALLIED');

-- ============================================
-- WARS
-- ============================================

ALTER TABLE faction_wars ADD COLUMN name TEXT;
ALTER TABLE faction_wars ADD COLUMN briefing TEXT;
ALTER TABLE faction_wars ADD COLUMN victory_score INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE faction_wars ADD COLUMN last_tick_at TEXT; -- when the factions' own forces last scored
ALTER TABLE faction_wars ADD COLUMN ended_at TEXT;
ALTER TABLE faction_wars ADD COLUMN settlement_id TEXT; -- set once, by the request that ends the war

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

-- ============================================
-- FACTIONS
-- ============================================

UPDATE factions SET military_power = 70, allied_factions = '["fact-network","fact-ncpd"]', enemy_factions = '["fact-union","fact-circuit"]',
    description = 'Your employer, and everyone else''s. Omnideliver moves nine packages in ten and would like the tenth.' WHERE id = 'fact-omni';
UPDATE factions SET military_power = 45, allied_factions = '["fact-omni","fact-ascend"]', enemy_factions = '["fact-saints"]',
    description = 'They own the cables, the towers and the quiet between calls. Nothing connects without them.' WHERE id = 'fact-network';
UPDATE factions SET military_power = 45, allied_factions = '["fact-saints"]', enemy_factions = '["fact-omni"]',
    description = 'Couriers who read their contracts. They want breaks, helmets, and a rating system with an appeal button.' WHERE id = 'fact-union';
UPDATE factions SET military_power = 60, allied_factions = '["fact-saints"]', enemy_factions = '["fact-tigers","fact-ncpd","fact-omni"]',
    description = 'Smugglers with a reputation for delivering. If it has no paperwork, they have a price for it.' WHERE id = 'fact-circuit';
UPDATE factions SET military_power = 40, allied_factions = '[]', enemy_factions = '["fact-trauma","fact-ascend"]',
    description = 'They call the body a draft. Most people cross the street; some cross it to join.' WHERE id = 'fact-collective';
UPDATE factions SET military_power = 55, allied_factions = '["fact-ncpd"]', enemy_factions = '["fact-collective"]',
    description = 'Paramedics with armour plating. They will save your life, then invoice it.' WHERE id = 'fact-trauma';
UPDATE factions SET military_power = 75, allied_factions = '["fact-omni","fact-trauma"]', enemy_factions = '["fact-circuit","fact-tigers"]', colors_primary = '#4488FF',
    description = 'Outnumbered, underpaid and heavily armed. They protect the districts that can afford it.' WHERE id = 'fact-ncpd';
UPDATE factions SET military_power = 65, allied_factions = '[]', enemy_factions = '["fact-circuit","fact-ncpd"]',
    description = 'A street gang that treats chrome as a religion and territory as a sacrament.' WHERE id = 'fact-tigers';
UPDATE factions SET military_power = 40, allied_factions = '["fact-union","fact-circuit"]', enemy_factions = '["fact-network","fact-ascend"]',
    description = 'Hackers who think every locked file is a hostage. They work at night and leave notes.' WHERE id = 'fact-saints';
UPDATE factions SET military_power = 50, allied_factions = '["fact-network"]', enemy_factions = '["fact-saints","fact-collective"]', colors_primary = '#D4A017',
    description = 'They hear the Algorithm and call it scripture. The collection plate takes biometrics.' WHERE id = 'fact-ascend';

-- ============================================
-- DISTRICTS
-- ============================================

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

UPDATE mission_definitions SET source_faction_id = 'fact-union', reputation_rewards = '{"fact-union":7,"fact-omni":-2}', failure_reputation_penalty = '{"fact-union":-5}' WHERE id = 'msn-noodles';
UPDATE mission_definitions SET source_faction_id = 'fact-omni', reputation_rewards = '{"fact-omni":7,"fact-union":-2}', failure_reputation_penalty = '{"fact-omni":-5}' WHERE id = 'msn-signature';
UPDATE mission_definitions SET source_faction_id = 'fact-trauma', reputation_rewards = '{"fact-trauma":7}', failure_reputation_penalty = '{"fact-trauma":-5}' WHERE id = 'msn-clinic';
UPDATE mission_definitions SET source_faction_id = 'fact-saints', reputation_rewards = '{"fact-saints":9,"fact-network":-3}', failure_reputation_penalty = '{"fact-saints":-5}' WHERE id = 'msn-deaddrop';
UPDATE mission_definitions SET source_faction_id = 'fact-tigers', reputation_rewards = '{"fact-tigers":9,"fact-circuit":-3}', failure_reputation_penalty = '{"fact-tigers":-5}' WHERE id = 'msn-contested';
UPDATE mission_definitions SET source_faction_id = 'fact-circuit', reputation_rewards = '{"fact-circuit":10,"fact-tigers":-3,"fact-ncpd":-2}', failure_reputation_penalty = '{"fact-circuit":-5}' WHERE id = 'msn-crate';
UPDATE mission_definitions SET source_faction_id = 'fact-trauma', reputation_rewards = '{"fact-trauma":10}', failure_reputation_penalty = '{"fact-trauma":-5}' WHERE id = 'msn-tunnels';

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
