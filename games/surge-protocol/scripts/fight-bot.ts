/** Somebody to play fights for the balance report and its tests: untrained, never heals, never runs. */

import { ISSUED } from '../src/api/combat/fights';
import type { Courier } from '../src/game/balance';
import {
  act, attackOptions, createFight, reachableTiles, type Fight, type Fighter, type Weapon,
} from '../src/game/combat/engine';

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
export function fighter({ tier, attributes: a }: Courier): Parameters<typeof createFight>[0] {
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

/** Play an encounter a number of times. */
export function simulate(courier: Courier, enemies: Parameters<typeof createFight>[1], times: number): Fight[] {
  const me = fighter(courier);
  return Array.from({ length: times }, () => {
    const fight = createFight({ ...me }, enemies, false);
    play(fight);
    return fight;
  });
}
