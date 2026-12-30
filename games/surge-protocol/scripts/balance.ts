/**
 * What the game's numbers should do, without players: `npm run balance`.
 *
 * Jobs are worked out exactly (src/game/balance.ts). Fights are played with the
 * real rules by somebody who walks to the best shot and takes it, never heals,
 * never runs, and has not trained to fight.
 */

import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DEFEAT_BILL, ISSUED } from '../src/api/combat/fights';
import { expectJob, expectTier, typicalCourier, type Courier, type TierPoints } from '../src/game/balance';
import {
  act, attackOptions, createFight, reachableTiles, type Fight, type Fighter, type Weapon,
} from '../src/game/combat/engine';
import { DRONES, ERRANDS, flyErrand, REPAIR_SHARE, type DroneModel } from '../src/game/drones';
import { JOBS_PER_DAY } from '../src/game/jobs';
import { TIER_XP } from '../src/game/progression';

const FIGHTS = 400; // right to about 5 points
const TRIPS = 20_000;

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('migrations/0001_initial.sql', 'utf8'));
const points = db
  .prepare('SELECT tier_number AS tier, skill_points_granted AS skill, attribute_points_granted AS attribute FROM tier_definitions')
  .all() as unknown as TierPoints[];

const percent = (n: number) => `${Math.round(n * 100)}%`;
function table(title: string, rows: Array<Record<string, unknown>>) {
  console.log(`\n${title}`);
  console.table(rows);
}

/** Gear by tier: what couriers start with, then the cheap shop, then the good one. */
const GEAR: Array<{ from: number; melee: Weapon; ranged: Weapon; armor: number; clumsy: number }> = [
  { from: 1, ...ISSUED, armor: 0, clumsy: 0 },
  {
    // Monoblade, Kestrel 9, Padded Jacket, Courier Helmet
    from: 2, armor: 2, clumsy: 0,
    melee: { ...ISSUED.melee, damage: 9, accuracy: 1 }, ranged: { ...ISSUED.ranged, damage: 6, accuracy: 1 },
  },
  {
    // Widowmaker, Longshot, Riot Vest, Courier Helmet
    from: 4, armor: 5, clumsy: 1,
    melee: { ...ISSUED.melee, damage: 14, accuracy: 2 }, ranged: { ...ISSUED.ranged, damage: 8, accuracy: 1, range: 6 },
  },
];

/** Like loadCourier in api/combat/fights.ts. */
function fighter({ tier, attributes: a }: Courier): Parameters<typeof createFight>[0] {
  const gear = GEAR.findLast((g) => g.from <= tier)!;
  const edge = (value: number) => Math.floor((value - 10) / 2) + 2;
  return {
    id: 'me', name: 'Ghost', hp: 100, maxHp: 100, armor: gear.armor,
    evasion: edge(a.AGI) - gear.clumsy, speed: 3 + (edge(a.VEL) > 0 ? 1 : 0), initiative: edge(a.VEL),
    bonus: { melee: edge(a.PWR) + Math.floor(tier / 2), ranged: edge(a.VEL) + Math.floor(tier / 2) },
    weapons: [gear.melee, gear.ranged],
  };
}

/** Each turn, the tile and shot with the most damage to expect. */
function play(fight: Fight) {
  while (!fight.outcome && fight.round < 40) {
    const { player } = fight;
    const from = { x: player.x, y: player.y };
    let best: { score: number; tile: { x: number; y: number }; shot?: ReturnType<typeof attackOptions>[number] } = { score: 0, tile: from };
    for (const tile of [from, ...reachableTiles(fight)]) {
      Object.assign(player, tile);
      for (const shot of attackOptions(fight)) {
        const target = fight.enemies.find((e) => e.id === shot.targetId)! as Fighter;
        const { damage } = player.weapons.find((w) => w.kind === shot.weapon)!;
        // Among equals, the one closest to going down
        const score = (shot.chance * Math.min(target.hp, 7 + damage - target.armor)) / 100 + 1 / target.hp;
        if (score > best.score) best = { score, tile, shot };
      }
    }
    Object.assign(player, from);
    if (!best.shot) {
      act(fight, { type: 'END' });
      continue;
    }
    if (best.tile !== from) act(fight, { type: 'MOVE', ...best.tile });
    act(fight, { type: 'ATTACK', targetId: best.shot.targetId, weapon: best.shot.weapon });
    if (best.tile === from && !fight.outcome) act(fight, { type: 'END' });
  }
}

table('Daily jobs, by tier', Array.from({ length: 10 }, (_, i) => expectTier(i + 1, points)).map((t) => ({
  tier: t.tier, 'check passes': percent(t.pass), 'no damage': percent(t.perfect), 'cargo left': `${Math.round(t.cargo)}%`,
  'pay per job': t.payPerJob, 'pay per day': t.payPerJob * JOBS_PER_DAY,
  'jobs to next tier': t.jobsToNext, days: t.jobsToNext && Math.ceil(t.jobsToNext / JOBS_PER_DAY),
})));

const missions = db
  .prepare('SELECT id, name, tier_requirement AS tier, base_pay AS pay, xp_reward AS xp, damage_penalty_per_percent AS penalty FROM mission_definitions ORDER BY tier, pay')
  .all() as Array<{ id: string; name: string; tier: number; pay: number; xp: number; penalty: number }>;
table('Standing missions, which can be done again at once', missions.map((m) => {
  const steps = db
    .prepare('SELECT objective_type AS type, completion_conditions AS conditions FROM mission_objectives WHERE mission_definition_id = ?')
    .all(m.id) as Array<{ type: 'SKILL_CHECK'; conditions: string }>;
  const job = { pay: m.pay, steps: steps.map((s) => ({ type: s.type, conditions: JSON.parse(s.conditions) })) };
  const result = expectJob(typicalCourier(m.tier, points), job, m.penalty);
  return {
    mission: m.name, tier: m.tier, 'check passes': percent(result.pass), 'cargo left': `${Math.round(result.cargo)}%`,
    'pay each time': Math.round(result.pay), xp: m.xp,
    'times to tier 10': Math.ceil((TIER_XP[9]! - TIER_XP[m.tier - 1]!) / m.xp),
  };
}));

const encounters = db
  .prepare('SELECT name, difficulty_rating AS tier, cred_reward AS credits, enemy_spawn_groups AS enemies FROM combat_encounters ORDER BY 2')
  .all() as Array<{ name: string; tier: number; credits: number; enemies: string }>;
table(`Fights, played ${FIGHTS} times each`, encounters.flatMap((e) =>
  [e.tier, e.tier + 1, e.tier + 3].map((tier) => {
    const me = fighter(typicalCourier(tier, points));
    const fights = Array.from({ length: FIGHTS }, () => {
      const fight = createFight({ ...me }, JSON.parse(e.enemies), false);
      play(fight);
      return fight;
    });
    const won = fights.filter((f) => f.outcome === 'VICTORY').length / FIGHTS;
    const mean = (value: (f: Fight) => number) => Math.round(fights.reduce((sum, f) => sum + value(f), 0) / FIGHTS);
    return {
      fight: e.name, 'opens at': e.tier, tier, won: percent(won), 'health lost': mean((f) => f.damageTaken), rounds: mean((f) => f.round),
      'pay on average': Math.round(won * e.credits - (1 - won) * DEFEAT_BILL),
    };
  })
));

table('Drone errands, no Hacking, clear skies', Object.values(ERRANDS).flatMap((errand) => errand.models.map((code) => {
  const model: DroneModel = DRONES[code];
  const trips = Array.from({ length: TRIPS }, () => flyErrand(errand, 0));
  const net = trips.reduce((sum, t) => sum + t.credits - (t.damage * model.price * REPAIR_SHARE) / 100, 0) / TRIPS;
  return {
    errand: errand.name, drone: model.name, hours: errand.hours, 'profit per trip': Math.round(net),
    'per hour': Math.round(net / errand.hours), 'trips to pay for it': net > 0 ? Math.ceil(model.price / net) : 'never',
  };
})));
