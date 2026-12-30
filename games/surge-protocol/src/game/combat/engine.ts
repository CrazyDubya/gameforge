/**
 * The rules of a fight. No database and no network: every function takes a fight
 * and returns or changes it, so the server can run a whole exchange in one request.
 *
 * On their turn a fighter may move once and act once. An attack is 2d6 plus a
 * bonus against 7 plus the target's evasion; a 2 always misses, a 12 always hits
 * hard. After the courier's turn every enemy takes theirs.
 */

import { OVERCLOCK_DAMAGE, type Ability } from './abilities';
import { ENEMIES } from './enemies';

// =============================================================================
// TYPES
// =============================================================================

export interface Point {
  x: number;
  y: number;
}

export type WeaponKind = 'melee' | 'ranged';

export interface Weapon {
  name: string;
  kind: WeaponKind;
  /** Added to 2d6 */
  damage: number;
  accuracy: number;
  /** Ranged only. Up to twice this far is possible, but harder. */
  range?: number;
}

export interface Fighter extends Point {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  /** Taken off every hit */
  armor: number;
  evasion: number;
  speed: number;
  initiative: number;
  bonus: Record<WeaponKind, number>;
  weapons: Weapon[];
  guarding: boolean;
  aiming: boolean;
  /** Loses its next turn */
  stunned?: boolean;
  /** Its next hit does more damage */
  overclocked?: boolean;
}

export type Outcome = 'VICTORY' | 'DEFEAT' | 'RETREAT';

export interface FightEvent {
  round: number;
  actorId: string;
  kind: 'move' | 'hit' | 'miss' | 'guard' | 'aim' | 'heal' | 'flee' | 'ability' | 'down' | 'end';
  text: string;
  targetId?: string;
  amount?: number;
  /** Where a move ended */
  to?: Point;
}

export interface Fight {
  round: number;
  player: Fighter;
  enemies: Fighter[];
  cover: Point[];
  canFlee: boolean;
  moved: boolean;
  acted: boolean;
  /** What the courier's track gives them, once per fight */
  ability?: Ability & { used: boolean };
  /** The courier's tier when it started, for the balance report */
  tier?: number;
  outcome: Outcome | null;
  damageDealt: number;
  damageTaken: number;
  log: FightEvent[];
}

export type Action =
  | { type: 'MOVE'; x: number; y: number }
  | { type: 'ATTACK'; targetId: string; weapon: WeaponKind }
  | { type: 'AIM' }
  | { type: 'ABILITY' }
  | { type: 'GUARD' }
  | { type: 'HEAL'; amount: number; name: string }
  | { type: 'FLEE' }
  | { type: 'END' };

/** The player asked for something the rules do not allow. */
export class RuleError extends Error {}

// =============================================================================
// RULES
// =============================================================================

export const WIDTH = 8;
export const HEIGHT = 6;

const BASE_DEFENSE = 7;
const GUARD_BONUS = 3;
const AIM_BONUS = 3;
const COVER_BONUS = 2;
const LONG_RANGE_PENALTY = 2;
const POINT_BLANK_PENALTY = 2;
const FLEE_DIFFICULTY = 7;
const LOG_LIMIT = 60;

/** Crates, cars and pillars. Standing on one shields from shots, not from fists. */
const COVER_LAYOUTS: Point[][] = [
  [{ x: 2, y: 1 }, { x: 2, y: 4 }, { x: 5, y: 1 }, { x: 5, y: 4 }],
  [{ x: 1, y: 2 }, { x: 3, y: 3 }, { x: 4, y: 1 }, { x: 6, y: 3 }],
  [{ x: 2, y: 3 }, { x: 3, y: 0 }, { x: 4, y: 5 }, { x: 5, y: 2 }],
];

const die = () => Math.floor(Math.random() * 6) + 1;
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
export const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inCover = (fight: Fight, p: Point) => fight.cover.some((c) => same(c, p));
const standing = (fight: Fight) => fight.enemies.filter((e) => e.hp > 0);

/** Chance in percent that 2d6 reaches a number, given that 2 fails and 12 passes. */
function odds(needed: number): number {
  let ways = 0;
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      const roll = a + b;
      if (roll === 12 || (roll !== 2 && roll >= needed)) ways++;
    }
  }
  return Math.round((ways / 36) * 100);
}

/** What 2d6 must show for a hit, or null if the target is out of reach. */
function toHit(fight: Fight, attacker: Fighter, target: Fighter, weapon: Weapon): number | null {
  const gap = distance(attacker, target);
  let needed =
    BASE_DEFENSE + target.evasion + (target.guarding ? GUARD_BONUS : 0) -
    attacker.bonus[weapon.kind] - weapon.accuracy - (attacker.aiming ? AIM_BONUS : 0);

  if (weapon.kind === 'melee') return gap <= 1 ? needed : null;

  const range = weapon.range ?? 4;
  if (gap > range * 2) return null;
  if (gap > range) needed += LONG_RANGE_PENALTY;
  if (gap <= 1) needed += POINT_BLANK_PENALTY;
  else if (inCover(fight, target)) needed += COVER_BONUS;
  return needed;
}

/** The player's chance to hit each enemy with each weapon. */
export function attackOptions(fight: Fight) {
  return standing(fight).flatMap((target) =>
    fight.player.weapons.flatMap((weapon) => {
      const needed = toHit(fight, fight.player, target, weapon);
      return needed === null ? [] : [{ targetId: target.id, weapon: weapon.kind, chance: odds(needed) }];
    })
  );
}

const fleeNumber = (fight: Fight) =>
  FLEE_DIFFICULTY - fight.player.evasion + standing(fight).filter((e) => distance(e, fight.player) <= 1).length;

export const fleeChance = (fight: Fight) => (fight.canFlee ? odds(fleeNumber(fight)) : 0);

/** Every tile a fighter can walk to, with its distance. Other fighters block the way. */
function walk(fight: Fight, from: Fighter): Array<Point & { steps: number }> {
  const blocked = [fight.player, ...fight.enemies].filter((f) => f.hp > 0 && f.id !== from.id);
  const seen: Array<Point & { steps: number }> = [{ x: from.x, y: from.y, steps: 0 }];
  for (const at of seen) {
    if (at.steps === from.speed) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = { x: at.x + dx, y: at.y + dy, steps: at.steps + 1 };
      if (next.x < 0 || next.y < 0 || next.x >= WIDTH || next.y >= HEIGHT) continue;
      if (seen.some((s) => same(s, next)) || blocked.some((b) => same(b, next))) continue;
      seen.push(next);
    }
  }
  return seen;
}

export const reachableTiles = (fight: Fight): Point[] =>
  fight.outcome || fight.moved
    ? []
    : walk(fight, fight.player).filter((p) => p.steps > 0).map(({ x, y }) => ({ x, y }));

// =============================================================================
// A FIGHT
// =============================================================================

export function createFight(
  player: Omit<Fighter, 'x' | 'y' | 'guarding' | 'aiming'>,
  groups: Array<{ type: string; count: number }>,
  canFlee: boolean,
  ability?: Ability
): Fight {
  const types = groups.flatMap(({ type, count }) => Array<string>(count).fill(type));
  const rows = [2, 3, 1, 4, 0, 5];
  const enemies = types.map((type, i): Fighter => {
    const t = ENEMIES[type];
    if (!t) throw new Error(`Unknown enemy: ${type}`);
    const twins = types.filter((other) => other === type).length > 1;
    const number = types.slice(0, i + 1).filter((other) => other === type).length;
    return {
      id: `enemy-${i + 1}`,
      name: twins ? `${t.name} ${number}` : t.name,
      hp: t.hp, maxHp: t.hp, armor: t.armor, evasion: t.evasion, speed: t.speed,
      initiative: t.initiative,
      bonus: { melee: t.bonus, ranged: t.bonus },
      weapons: [t.weapon],
      guarding: false, aiming: false,
      x: WIDTH - 1 - (i % 2), y: rows[i % rows.length]!,
    };
  });

  const fight: Fight = {
    round: 1,
    player: { ...player, guarding: false, aiming: false, x: 0, y: 2 },
    enemies,
    cover: COVER_LAYOUTS[Math.floor(Math.random() * COVER_LAYOUTS.length)]!,
    canFlee, moved: false, acted: false, outcome: null, damageDealt: 0, damageTaken: 0, log: [],
    ...(ability ? { ability: { ...ability, used: false } } : {}),
  };

  // Whoever is quicker goes first. Ties go to the courier.
  const mine = die() + die() + player.initiative;
  const theirs = die() + die() + Math.max(...enemies.map((e) => e.initiative));
  if (theirs > mine) {
    note(fight, { actorId: enemies[0]!.id, kind: 'move', text: 'They move first.' });
    enemyTurns(fight);
  }
  return fight;
}

function note(fight: Fight, event: Omit<FightEvent, 'round'>) {
  fight.log.push({ round: fight.round, ...event });
  if (fight.log.length > LOG_LIMIT) fight.log.splice(0, fight.log.length - LOG_LIMIT);
}

function attack(fight: Fight, attacker: Fighter, target: Fighter, weapon: Weapon) {
  const needed = toHit(fight, attacker, target, weapon);
  if (needed === null) throw new RuleError(`${target.name} is out of reach`);
  attacker.aiming = false;

  const roll = die() + die();
  const critical = roll === 12;
  const event = { actorId: attacker.id, targetId: target.id };
  if (roll === 2 || (!critical && roll < needed)) {
    note(fight, { ...event, kind: 'miss', text: `${attacker.name} misses ${target.name} with the ${weapon.name}.` });
    return;
  }

  const raw =
    die() + die() + weapon.damage + Math.min(4, Math.max(0, roll - needed)) + (attacker.overclocked ? OVERCLOCK_DAMAGE : 0);
  attacker.overclocked = false;
  const amount = Math.max(1, Math.floor(raw * (critical ? 1.5 : 1)) - target.armor);
  const lost = Math.min(target.hp, amount);
  target.hp -= lost;
  if (target === fight.player) fight.damageTaken += lost;
  else fight.damageDealt += lost;

  note(fight, {
    ...event, kind: 'hit', amount,
    text: `${critical ? 'Critical! ' : ''}${attacker.name} hits ${target.name} with the ${weapon.name} for ${amount}.`,
  });
  if (target.hp === 0 && target !== fight.player) note(fight, { ...event, kind: 'down', text: `${target.name} goes down.` });

  if (fight.player.hp === 0) finish(fight, 'DEFEAT', 'You go down.');
  else if (standing(fight).length === 0) finish(fight, 'VICTORY', 'The street is yours.');
}

function finish(fight: Fight, outcome: Outcome, text: string) {
  fight.outcome = outcome;
  note(fight, { actorId: fight.player.id, kind: 'end', text });
}

/** Why the ability cannot be used now, or null. */
export function abilityProblem(fight: Fight): string | null {
  const { ability, player } = fight;
  if (!ability) return 'You have no ability. Choose a track first.';
  if (fight.outcome) return 'This fight is over';
  if (ability.used) return 'You already used this in this fight';
  if (ability.code === 'BURST' && !fight.moved) return 'Move first';
  if (ability.code === 'BLUFF' && !shaken(fight)) return 'Nobody is hurt enough to listen';
  if (ability.code === 'BRACE' && player.guarding) return 'You are already guarding';
  return null;
}

/** The enemy closest to giving up, if any is hurt enough. */
const shaken = (fight: Fight) =>
  standing(fight).filter((e) => e.hp * 3 <= e.maxHp).sort((a, b) => a.hp - b.hp)[0];

function useAbility(fight: Fight) {
  const problem = abilityProblem(fight);
  if (problem) throw new RuleError(problem);
  const { player } = fight;
  const ability = fight.ability!;
  ability.used = true;
  const say = (text: string, targetId?: string) =>
    note(fight, { actorId: player.id, kind: 'ability', text: `${ability.name}! ${text}`, ...(targetId ? { targetId } : {}) });

  switch (ability.code) {
    case 'BURST':
      fight.moved = false;
      say(`${player.name} is still moving.`);
      break;
    case 'BRACE':
      player.guarding = true;
      say(`${player.name} guards.`);
      break;
    case 'GLITCH': {
      const target = standing(fight).sort((a, b) => distance(a, player) - distance(b, player))[0]!;
      target.stunned = true;
      say(`${target.name} cannot see straight.`, target.id);
      break;
    }
    case 'BLUFF': {
      const target = shaken(fight)!;
      target.hp = 0;
      say(`${target.name} gives up and leaves.`, target.id);
      if (standing(fight).length === 0) finish(fight, 'VICTORY', 'The street is yours.');
      break;
    }
    case 'OVERCLOCK':
      player.overclocked = true;
      say('The weapon starts to hum.');
      break;
  }
}

/** Do one thing on the player's turn. The enemies answer once the turn is over. */
export function act(fight: Fight, action: Action): void {
  if (fight.outcome) throw new RuleError('This fight is over');
  const { player } = fight;

  if (action.type === 'MOVE') {
    if (fight.moved) throw new RuleError('You already moved this turn');
    if (!reachableTiles(fight).some((p) => same(p, action))) throw new RuleError('You cannot get there this turn');
    player.x = action.x;
    player.y = action.y;
    fight.moved = true;
    note(fight, {
      actorId: player.id, kind: 'move', to: { x: action.x, y: action.y },
      text: `${player.name} moves${inCover(fight, player) ? ' into cover' : ''}.`,
    });
  } else if (action.type === 'ABILITY') {
    useAbility(fight);
  } else if (action.type !== 'END') {
    if (fight.acted) throw new RuleError('You already acted this turn');
    switch (action.type) {
      case 'ATTACK': {
        const target = standing(fight).find((e) => e.id === action.targetId);
        const weapon = player.weapons.find((w) => w.kind === action.weapon);
        if (!target || !weapon) throw new RuleError('Pick someone who is still standing');
        attack(fight, player, target, weapon);
        break;
      }
      case 'AIM':
        player.aiming = true;
        note(fight, { actorId: player.id, kind: 'aim', text: `${player.name} takes aim.` });
        break;
      case 'GUARD':
        player.guarding = true;
        note(fight, { actorId: player.id, kind: 'guard', text: `${player.name} guards.` });
        break;
      case 'HEAL': {
        const amount = Math.min(action.amount, player.maxHp - player.hp);
        if (amount <= 0) throw new RuleError('You are not hurt');
        player.hp += amount;
        note(fight, { actorId: player.id, kind: 'heal', amount, text: `${player.name} uses a ${action.name} and recovers ${amount}.` });
        break;
      }
      case 'FLEE': {
        if (!fight.canFlee) throw new RuleError('There is no way out of this one');
        const roll = die() + die();
        if (roll === 12 || (roll !== 2 && roll >= fleeNumber(fight))) finish(fight, 'RETREAT', `${player.name} gets away.`);
        else note(fight, { actorId: player.id, kind: 'flee', text: `${player.name} looks for a way out and finds none.` });
        fight.moved = true;
        break;
      }
    }
    fight.acted = true;
  }

  if (!fight.outcome && (action.type === 'END' || (fight.moved && fight.acted))) {
    enemyTurns(fight);
    if (!fight.outcome) fight.round++;
    fight.moved = false;
    fight.acted = false;
    player.guarding = false;
  }
}

function enemyTurns(fight: Fight) {
  const quickest = [...standing(fight)].sort((a, b) => b.initiative - a.initiative);
  for (const enemy of quickest) {
    if (fight.outcome) return;
    if (enemy.stunned) {
      enemy.stunned = false;
      note(fight, { actorId: enemy.id, kind: 'move', text: `${enemy.name} loses a turn.` });
      continue;
    }
    const weapon = enemy.weapons[0]!;
    const spot = chooseSpot(fight, enemy, weapon);
    if (!same(spot, enemy)) {
      enemy.x = spot.x;
      enemy.y = spot.y;
      note(fight, {
        actorId: enemy.id, kind: 'move', to: spot,
        text: `${enemy.name} ${inCover(fight, enemy) ? 'takes cover' : 'moves'}.`,
      });
    }
    if (toHit(fight, enemy, fight.player, weapon) !== null) attack(fight, enemy, fight.player, weapon);
  }
}

/** Fists close in. Guns look for a tile in range, in cover if they can. */
function chooseSpot(fight: Fight, enemy: Fighter, weapon: Weapon): Point {
  const score = (p: Point & { steps: number }) => {
    const gap = distance(p, fight.player);
    if (weapon.kind === 'melee') return gap * 10 + p.steps;
    const range = weapon.range ?? 4;
    const tooFar = Math.max(0, gap - range) * 10;
    return tooFar + (gap <= 1 ? 15 : 0) + (inCover(fight, p) ? 0 : 5) + p.steps;
  };
  const best = walk(fight, enemy).reduce((a, b) => (score(b) < score(a) ? b : a));
  return { x: best.x, y: best.y };
}
