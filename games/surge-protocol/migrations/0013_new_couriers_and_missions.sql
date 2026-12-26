-- Character creation and playable missions
--
-- The mission API wrote to tables that no migration created. It now stores a
-- run in character_missions (which saves, ratings and admin stats already read)
-- and copies mission_objectives into mission_checkpoints when a run starts.

-- Values the API accepts or writes that the lookup tables did not have
INSERT OR IGNORE INTO enum_sex_type (value) VALUES ('NONBINARY'), ('SYNTHETIC'), ('UNKNOWN');
INSERT OR IGNORE INTO enum_mission_status (value) VALUES ('COMPLETED');

-- ============================================
-- MISSION RUNS
-- ============================================

ALTER TABLE character_missions ADD COLUMN started_at TEXT;
ALTER TABLE character_missions ADD COLUMN time_limit_minutes INTEGER;
ALTER TABLE character_missions ADD COLUMN current_state TEXT; -- JSON
ALTER TABLE character_missions ADD COLUMN customer_rating INTEGER;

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

-- ============================================
-- STARTER CONTENT
-- ============================================

INSERT OR IGNORE INTO skill_definitions (id, code, name, description, category, governing_attribute_id) VALUES
('skill-driving', 'DRIVING', 'Driving', 'Handling a vehicle at speed.', 'VEHICLE', 'attr-vel'),
('skill-stealth', 'STEALTH', 'Stealth', 'Moving without being seen.', 'MOVEMENT', 'attr-agi'),
('skill-hacking', 'HACKING', 'Hacking', 'Getting past digital security.', 'HACKING', 'attr-int'),
('skill-streetwise', 'STREETWISE', 'Streetwise', 'Reading and handling the street.', 'SOCIAL', 'attr-pre'),
('skill-observation', 'OBSERVATION', 'Observation', 'Spotting trouble early.', 'SURVIVAL', 'attr-prc');

INSERT OR IGNORE INTO mission_definitions
    (id, code, name, description, briefing_text, mission_type, cargo_type, cargo_weight_kg, difficulty_rating, tier_requirement, is_repeatable, time_limit_minutes, distance_km, base_pay, xp_reward, rating_reward, failure_rating_penalty, damage_penalty_per_percent) VALUES
('msn-noodles', 'NIGHT_SHIFT_NOODLES', 'Noodles for the Night Shift', 'Eleven bowls for a server farm crew. They tip on temperature.', 'Wong''s has the order boxed. Get it across the district while it steams.', 'DELIVERY_EXPRESS', 'FOOD_HOT', 4, 2, 1, 1, 25, 3, 60, 25, 0.02, 0.05, 0),
('msn-signature', 'SIGNATURE_REQUIRED', 'Signature Required', 'A paper contract, because someone does not trust the network.', 'Hand it to the named recipient. Nobody else.', 'DELIVERY_STANDARD', 'DOCUMENT', 1, 2, 1, 1, 40, 5, 80, 30, 0.02, 0.05, 1),
('msn-clinic', 'HOLLOWS_CLINIC', 'Medical Run to Hollows Clinic', 'Get critical supplies to a clinic in The Hollows before they spoil.', 'Glass vials. Mind the potholes.', 'DELIVERY_FRAGILE', 'MEDICAL_SUPPLIES', 6, 4, 1, 1, 45, 6, 120, 40, 0.03, 0.08, 1),
('msn-deaddrop', 'PLATFORM_NINE', 'Dead Drop, Platform Nine', 'Leave a drive on a closed subway platform. Do not be seen.', 'Cameras sweep the platform. Time it.', 'DEAD_DROP', 'DATA_PHYSICAL', 1, 5, 2, 1, 45, 9, 220, 70, 0.03, 0.08, 1),
('msn-contested', 'CONTESTED_BLOCK', 'Contested Block Courier', 'Two crews claim the same street. Your delivery is on it.', 'Talk your way through. They know the uniform.', 'DELIVERY_CONTESTED', 'PACKAGE_MEDIUM', 10, 6, 2, 1, 50, 10, 260, 80, 0.04, 0.1, 1),
('msn-crate', 'UNMARKED_CRATE', 'Unmarked Crate, Sector 7', 'Collect a sealed crate from the docks. No questions asked.', 'Customs patrols the exits. Find the gap.', 'DELIVERY_COVERT', 'CONTRABAND', 14, 7, 3, 1, 50, 14, 480, 120, 0.05, 0.12, 3),
('msn-tunnels', 'TUNNEL_HAZMAT', 'Hazmat Recovery, Old Tunnels', 'Retrieve contaminated samples from the abandoned subway.', 'The lockout is still live. So is whatever is in the jars.', 'DELIVERY_HAZMAT', 'BIOLOGICALS', 8, 8, 3, 1, 70, 16, 650, 160, 0.05, 0.12, 4);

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
