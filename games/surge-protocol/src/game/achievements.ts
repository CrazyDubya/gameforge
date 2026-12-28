/**
 * Surge Protocol - What achievements and rankings count
 *
 * Every number comes from records the game keeps anyway, so nothing has to
 * report progress and nobody can claim what they did not do. Each entry is SQL
 * for one character, where `c` is their row in characters. achievement_definitions
 * names one in counter_type.
 */

import { FOUL_WEATHER } from './weather';

const delivered = (extra: string) =>
  `(SELECT COUNT(*) FROM character_missions r WHERE r.character_id = c.id AND r.status = 'COMPLETED' AND r.rating_change > 0 AND ${extra})`;

const wins = (extra = '') =>
  `(SELECT COUNT(*) FROM combat_instances f WHERE f.character_id = c.id AND f.outcome = 'VICTORY'${extra})`;

export const STATS: Record<string, string> = {
  DELIVERIES: 'c.total_deliveries',
  PERFECT_DELIVERIES: 'c.perfect_deliveries',
  // Daily jobs have an id that starts with job-
  DAILY_JOBS: delivered("r.mission_definition_id LIKE 'job-%'"),
  FOUL_WEATHER: delivered(`json_extract(r.current_state, '$.weather') IN (${FOUL_WEATHER.map((w) => `'${w}'`).join(', ')})`),
  FIGHTS_WON: wins(),
  UNTOUCHED_WINS: wins(' AND f.damage_taken_by_player = 0'),
  COLLECTOR_BEATEN: wins(" AND f.encounter_id = 'enc-collector'"),
  STREET_FIGHTS_BEATEN: `(SELECT COUNT(DISTINCT f.encounter_id) FROM combat_instances f
    JOIN combat_encounters e ON e.id = f.encounter_id
    WHERE f.character_id = c.id AND f.outcome = 'VICTORY' AND e.encounter_type = 'STREET')`,
  TIER: 'c.current_tier',
  TRACK_CHOSEN: '(c.track_id IS NOT NULL)',
  BEST_SKILL: '(SELECT COALESCE(MAX(s.current_level), 0) FROM character_skills s WHERE s.character_id = c.id)',
  EARNED: '(SELECT COALESCE(MAX(m.total_earned_career), 0) FROM character_finances m WHERE m.character_id = c.id)',
  SHOPS_USED: "(SELECT COUNT(DISTINCT v.vendor_id) FROM vendor_visits v WHERE v.character_id = c.id AND v.bought <> '{}')",
  HAGGLES_WON: '(SELECT COUNT(*) FROM vendor_visits v WHERE v.character_id = c.id AND v.haggle_change < 0)',
  BEST_STANDING:
    '(SELECT MAX(0, COALESCE(MAX(r.current_value), 0)) FROM character_reputations r WHERE r.character_id = c.id)',
  WAR_POINTS: '(SELECT COALESCE(SUM(w.points), 0) FROM war_contributions w WHERE w.character_id = c.id)',
  STORIES_DONE: "(SELECT COUNT(*) FROM character_stories s WHERE s.character_id = c.id AND s.status = 'DONE')",
  CLOSEST_PERSON:
    '(SELECT MAX(0, COALESCE(MAX(p.standing), 0)) FROM character_people p WHERE p.character_id = c.id)',
  CONTRACTS_DONE: "(SELECT COUNT(*) FROM courier_contracts k WHERE k.character_id = c.id AND k.status = 'DONE')",
  // Paid back the same day does not count: nobody took a risk
  LOANS_REPAID:
    '(SELECT COUNT(*) FROM courier_loans l WHERE l.character_id = c.id AND l.closed_on > l.taken_on AND l.was_late = 0)',
  ERRANDS_DONE: "(SELECT COUNT(*) FROM courier_errands e WHERE e.character_id = c.id AND e.status = 'DONE')",
  DRONES_OWNED: '(SELECT COUNT(*) FROM courier_drones d WHERE d.character_id = c.id AND d.sold_at IS NULL)',
  ACHIEVEMENT_POINTS: `(SELECT COALESCE(SUM(d.points), 0) FROM character_achievements a
    JOIN achievement_definitions d ON d.id = a.achievement_id WHERE a.character_id = c.id)`,
};

/** The boards on the rankings tab, by the stat they sort on. */
export const RANKINGS = [
  { stat: 'DELIVERIES', name: 'Deliveries' },
  { stat: 'FIGHTS_WON', name: 'Fights won' },
  { stat: 'WAR_POINTS', name: 'War points' },
  { stat: 'ACHIEVEMENT_POINTS', name: 'Achievement points' },
] as const;
