/**
 * Surge Protocol - Buying, keeping and sending drones
 *
 * The rules are in src/game/drones.ts. What an errand brings is rolled when the
 * drone leaves and stays hidden until it is collected, so nothing has to run
 * while it is away and calling it back early cannot dodge bad luck.
 *
 * Every change writes a new claim on the row it changes; the money and standing
 * that belong to it only move if that claim is there.
 */

import { nanoid } from 'nanoid';
import { getSkillBonuses, reputationStatement, xpStatement } from '../../db';
import { moneyStatements, type Guard } from '../../db/money';
import {
  ALWAYS_OPEN, DRONES, ERRANDS, findModel, flyErrand, MIN_FLYING, repairPrice, riskOf, salePrice, slotsFor,
  type DroneModel, type Errand,
} from '../../game/drones';
import { WEATHER, weatherNow } from '../../game/weather';
import { isFighting } from '../combat/fights';
import { DealError, getCredits, yen, type Note } from '../contracts/contracts';

export interface Pilot {
  tier: number;
  credits: number;
  slots: number;
  hacking: number;
}

export async function loadPilot(db: D1Database, characterId: string): Promise<Pilot> {
  const [character, credits, skill, bonuses] = await Promise.all([
    db.prepare('SELECT current_tier AS tier, track_id AS track FROM characters WHERE id = ?')
      .bind(characterId).first<{ tier: number; track: string | null }>(),
    getCredits(db, characterId),
    db.prepare(
      `SELECT cs.current_level AS level FROM character_skills cs JOIN skill_definitions sd ON sd.id = cs.skill_id
       WHERE cs.character_id = ? AND sd.code = 'HACKING'`
    ).bind(characterId).first<{ level: number }>(),
    getSkillBonuses(db, characterId),
  ]);
  if (!character) throw new DealError('NOT_FOUND', 'Character not found', 404);
  return {
    tier: character.tier,
    credits,
    slots: slotsFor(character.tier, character.track),
    hacking: (skill?.level ?? 0) + (bonuses.HACKING ?? 0),
  };
}

interface DroneRow {
  id: string;
  model: string;
  name: string;
  condition: number;
  following: number;
  errand_id: string | null;
  errand: string | null;
  back_at: string | null;
}

const OWNED = `SELECT d.id, d.model, d.name, d.condition, d.following, e.id AS errand_id, e.errand, e.back_at
  FROM courier_drones d LEFT JOIN courier_errands e ON e.drone_id = d.id AND e.status = 'OUT'
  WHERE d.character_id = ? AND d.sold_at IS NULL`;

async function getDrone(db: D1Database, characterId: string, id: string): Promise<DroneRow & { spec: DroneModel }> {
  const row = await db.prepare(`${OWNED} AND d.id = ?`).bind(characterId, id).first<DroneRow>();
  const spec = row && findModel(row.model);
  if (!spec) throw new DealError('NOT_FOUND', 'You have no such drone', 404);
  return { ...row, spec };
}

const today = () => new Date().toISOString().slice(0, 10);
const isBack = (backAt: string) => backAt <= new Date().toISOString();
const changed = () => new DealError('CHANGED', 'That drone just changed. Try again.', 409);

/** Whether the courier is on a job. Who rides along is settled before it starts. */
async function isWorking(db: D1Database, characterId: string): Promise<boolean> {
  const [fighting, run] = await Promise.all([
    isFighting(db, characterId),
    db.prepare("SELECT 1 FROM character_missions WHERE character_id = ? AND status = 'IN_PROGRESS'").bind(characterId).first(),
  ]);
  return fighting || run !== null;
}

/** Only for the drone that follows, or is about to. */
async function requireFree(db: D1Database, characterId: string): Promise<void> {
  if (await isWorking(db, characterId)) {
    throw new DealError('ON_THE_JOB', 'Finish the job first: your drone stays as it is until then');
  }
}

function requireHome(drone: DroneRow): void {
  if (drone.errand_id) throw new DealError('AWAY', `${drone.name} is on an errand`);
}

export async function describeDrones(db: D1Database, characterId: string, me: Pilot) {
  const [owned, flown, working] = await Promise.all([
    db.prepare(`${OWNED} ORDER BY d.bought_at, d.id`).bind(characterId).all<DroneRow>(),
    db.prepare('SELECT errand FROM courier_errands WHERE character_id = ? AND day = ?')
      .bind(characterId, today()).all<{ errand: string }>(),
    isWorking(db, characterId),
  ]);
  const weather = weatherNow();
  const flownToday = new Set(flown.results.map((r) => r.errand));

  return {
    credits: me.credits,
    slots: me.slots,
    onTheJob: working,
    weather: { name: WEATHER[weather].name, risk: WEATHER[weather].droneRisk },
    drones: owned.results.flatMap((d) => {
      const spec = findModel(d.model);
      if (!spec) return [];
      return [{
        id: d.id,
        model: d.model,
        modelName: spec.name,
        name: d.name,
        help: spec.help,
        condition: d.condition,
        following: d.following === 1,
        errand: d.errand ? { name: ERRANDS[d.errand]?.name ?? d.errand, backAt: d.back_at!, back: isBack(d.back_at!) } : null,
        canFly: d.condition >= MIN_FLYING,
        repairPrice: repairPrice(spec, d.condition),
        salePrice: salePrice(spec, d.condition),
      }];
    }),
    errands: Object.entries(ERRANDS).map(([code, errand]) => ({
      code,
      name: errand.name,
      about: errand.about,
      models: errand.models,
      hours: errand.hours,
      credits: errand.credits,
      xp: errand.xp,
      standing: Object.entries(errand.standing).map(([faction, change]) => ({ faction, change })),
      risk: riskOf(errand, me.hacking, WEATHER[weather].droneRisk),
      gone: code !== ALWAYS_OPEN && flownToday.has(code),
    })),
    models: Object.entries(DRONES as Record<string, DroneModel>).map(([code, m]) => ({
      code,
      name: m.name,
      about: m.about,
      help: m.help,
      price: m.price,
      problem: buyProblem(m, me, owned.results.length),
    })),
  };
}

function buyProblem(model: DroneModel, me: Pilot, owned: number): string | null {
  if (me.tier < model.minTier) return `Needs Tier ${model.minTier}`;
  if (owned >= me.slots) return `You can keep ${me.slots} drone${me.slots === 1 ? '' : 's'} at your tier`;
  if (me.credits < model.price) return `You have ${yen(me.credits)}`;
  return null;
}

const CAN_PAY = 'COALESCE((SELECT primary_currency_balance FROM character_finances WHERE character_id = ?), 0) >= ?';
const claimed = (table: 'courier_drones' | 'courier_errands', id: string, claim: string): Guard => ({
  sql: `EXISTS (SELECT 1 FROM ${table} WHERE id = ? AND claim = ?)`,
  params: [id, claim],
});

export async function buy(db: D1Database, characterId: string, me: Pilot, code: string): Promise<Note> {
  const model = findModel(code);
  if (!model) throw new DealError('NOT_FOUND', 'Nobody sells that', 404);
  const { n } = (await db
    .prepare('SELECT COUNT(*) AS n FROM courier_drones WHERE character_id = ? AND sold_at IS NULL')
    .bind(characterId).first<{ n: number }>())!;
  const problem = buyProblem(model, me, n);
  if (problem) throw new DealError(me.credits < model.price ? 'INSUFFICIENT_FUNDS' : 'NOT_ALLOWED', problem);

  const id = nanoid();
  const claim = nanoid();
  const [bought] = await db.batch([
    db
      .prepare(
        `INSERT INTO courier_drones (id, character_id, model, name, bought_at, claim)
         SELECT ?, ?, ?, ?, ?, ?
         WHERE (SELECT COUNT(*) FROM courier_drones WHERE character_id = ? AND sold_at IS NULL) < ? AND ${CAN_PAY}`
      )
      .bind(id, characterId, code, model.name, new Date().toISOString(), claim, characterId, me.slots, characterId, model.price),
    ...moneyStatements(db, { characterId, type: 'PURCHASE', change: -model.price, description: `${model.name} drone` },
      claimed('courier_drones', id, claim)),
  ]);
  if (!bought!.meta.changes) throw new DealError('CHANGED', 'Your credits or drones just changed. Try again.', 409);
  return { good: true, text: `The ${model.name} is yours: −${yen(model.price)}.` };
}

export async function rename(db: D1Database, characterId: string, id: string, name: string): Promise<Note> {
  await getDrone(db, characterId, id);
  await db.prepare('UPDATE courier_drones SET name = ? WHERE id = ?').bind(name, id).run();
  return { good: true, text: `It answers to ${name} now. Probably.` };
}

export async function follow(db: D1Database, characterId: string, id: string): Promise<Note> {
  const drone = await getDrone(db, characterId, id);
  requireHome(drone);
  if (drone.condition === 0) throw new DealError('BROKEN', `${drone.name} needs repairs first`);
  await requireFree(db, characterId);
  const ready = `EXISTS (SELECT 1 FROM courier_drones d WHERE d.id = ? AND d.sold_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM courier_errands e WHERE e.drone_id = d.id AND e.status = 'OUT'))`;
  const [, followed] = await db.batch([
    db.prepare(`UPDATE courier_drones SET following = 0 WHERE character_id = ? AND following = 1 AND ${ready}`).bind(characterId, id),
    db.prepare(`UPDATE courier_drones SET following = 1 WHERE id = ? AND ${ready}`).bind(id, id),
  ]);
  if (!followed!.meta.changes) throw changed();
  return { good: true, text: `${drone.name} follows you.` };
}

export async function stay(db: D1Database, characterId: string, id: string): Promise<Note> {
  const drone = await getDrone(db, characterId, id);
  if (drone.following) await requireFree(db, characterId);
  await db.prepare('UPDATE courier_drones SET following = 0 WHERE id = ?').bind(id).run();
  return { good: true, text: `${drone.name} stays home.` };
}

export async function repair(db: D1Database, characterId: string, id: string): Promise<Note> {
  const drone = await getDrone(db, characterId, id);
  requireHome(drone);
  if (drone.condition === 100) throw new DealError('NOT_DAMAGED', `${drone.name} is in perfect shape`);
  const price = repairPrice(drone.spec, drone.condition);
  if ((await getCredits(db, characterId)) < price) throw new DealError('INSUFFICIENT_FUNDS', `Repairs cost ${yen(price)}`);

  const claim = nanoid();
  const [repaired] = await db.batch([
    db
      .prepare(`UPDATE courier_drones SET condition = 100, claim = ? WHERE id = ? AND condition = ? AND sold_at IS NULL AND ${CAN_PAY}`)
      .bind(claim, id, drone.condition, characterId, price),
    ...moneyStatements(db, { characterId, type: 'REPAIR', change: -price, description: `Repairs: ${drone.name}` },
      claimed('courier_drones', id, claim)),
  ]);
  if (!repaired!.meta.changes) throw changed();
  return { good: true, text: `${drone.name} is as good as new: −${yen(price)}.` };
}

export async function sell(db: D1Database, characterId: string, id: string): Promise<Note> {
  const drone = await getDrone(db, characterId, id);
  requireHome(drone);
  if (drone.following) await requireFree(db, characterId);
  const price = salePrice(drone.spec, drone.condition);
  const claim = nanoid();
  const [sold] = await db.batch([
    db
      .prepare(
        `UPDATE courier_drones SET sold_at = ?, following = 0, claim = ?
         WHERE id = ? AND condition = ? AND sold_at IS NULL
           AND NOT EXISTS (SELECT 1 FROM courier_errands WHERE drone_id = ? AND status = 'OUT')`
      )
      .bind(new Date().toISOString(), claim, id, drone.condition, id),
    ...moneyStatements(db, { characterId, type: 'SALE', change: price, description: `${drone.spec.name} drone` },
      claimed('courier_drones', id, claim)),
  ]);
  if (!sold!.meta.changes) throw changed();
  return { good: true, text: `Sold ${drone.name}: +${yen(price)}.` };
}

function errandProblem(errand: Errand, drone: DroneRow): string | null {
  if (!(errand.models as string[]).includes(drone.model)) {
    return `This needs a ${errand.models.map((m) => DRONES[m].name).join(' or a ')}`;
  }
  if (drone.condition < MIN_FLYING) return `${drone.name} is too damaged to fly alone`;
  return null;
}

export async function send(db: D1Database, characterId: string, me: Pilot, id: string, code: string): Promise<Note> {
  const errand = Object.hasOwn(ERRANDS, code) ? ERRANDS[code] : undefined;
  if (!errand) throw new DealError('NOT_FOUND', 'There is no such errand', 404);
  const drone = await getDrone(db, characterId, id);
  requireHome(drone);
  const problem = errandProblem(errand, drone);
  if (problem) throw new DealError('NOT_ALLOWED', problem);
  if (drone.following) await requireFree(db, characterId);

  const now = Date.now();
  const { credits, damage } = flyErrand(errand, findModel(drone.model)!, me.hacking, WEATHER[weatherNow()].droneRisk);
  const errandId = nanoid();
  // The indexes allow one errand per drone, and each errand once a day
  const [sent] = await db.batch([
    db
      .prepare(
        `INSERT INTO courier_errands (id, character_id, drone_id, errand, day, left_at, back_at, credits, damage)
         SELECT ?, ?, id, ?, ?, ?, ?, ?, ? FROM courier_drones WHERE id = ? AND sold_at IS NULL
         ON CONFLICT DO NOTHING`
      )
      .bind(
        errandId, characterId, code, today(), new Date(now).toISOString(), new Date(now + errand.hours * 3_600_000).toISOString(),
        credits, damage, id
      ),
    db
      .prepare('UPDATE courier_drones SET following = 0 WHERE id = ? AND EXISTS (SELECT 1 FROM courier_errands WHERE id = ?)')
      .bind(id, errandId),
  ]);
  if (!sent!.meta.changes) throw new DealError('GONE', 'That errand is taken for today', 409);
  return { good: true, text: `${drone.name} is off: ${errand.name}, back in ${errand.hours} hour${errand.hours === 1 ? '' : 's'}.` };
}

/** Call a drone back early. It earns nothing. */
export async function recall(db: D1Database, characterId: string, id: string): Promise<Note> {
  const drone = await getDrone(db, characterId, id);
  if (!drone.errand_id) throw new DealError('HOME', `${drone.name} is already home`);
  if (isBack(drone.back_at!)) throw new DealError('BACK', `${drone.name} is back. Collect what it brought.`);
  const { meta } = await db
    .prepare("UPDATE courier_errands SET status = 'RECALLED', credits = 0 WHERE id = ? AND status = 'OUT'")
    .bind(drone.errand_id)
    .run();
  if (!meta.changes) throw changed();
  return { good: false, text: `${drone.name} turned around. No pay for half an errand.` };
}

export async function collect(db: D1Database, characterId: string, id: string): Promise<Note> {
  const drone = await getDrone(db, characterId, id);
  if (!drone.errand_id) throw new DealError('HOME', `${drone.name} has nothing for you`);
  if (!isBack(drone.back_at!)) throw new DealError('AWAY', `${drone.name} is not back yet`);
  const errand = ERRANDS[drone.errand!]!;
  const { credits, damage } = (await db
    .prepare('SELECT credits, damage FROM courier_errands WHERE id = ?')
    .bind(drone.errand_id).first<{ credits: number; damage: number }>())!;

  const claim = nanoid();
  const mine = claimed('courier_errands', drone.errand_id, claim);
  const [done] = await db.batch([
    db.prepare("UPDATE courier_errands SET status = 'DONE', claim = ? WHERE id = ? AND status = 'OUT'").bind(claim, drone.errand_id),
    db.prepare(`UPDATE courier_drones SET condition = MAX(0, condition - ?) WHERE id = ? AND ${mine.sql}`)
      .bind(damage, id, ...mine.params),
    ...moneyStatements(db, { characterId, type: 'DRONE', change: credits, description: `${drone.name}: ${errand.name}` }, mine),
    ...(errand.xp > 0 ? [xpStatement(db, characterId, errand.xp, mine)] : []),
    ...Object.entries(errand.standing).map(([faction, change]) =>
      reputationStatement(db, characterId, faction, change, mine as { sql: string; params: string[] })
    ),
  ]);
  if (!done!.meta.changes) throw changed();
  const trouble = credits < errand.credits;
  return {
    good: !trouble,
    text: `${errand.name}: +${yen(credits)}${errand.xp > 0 ? `, +${errand.xp} XP` : ''}.${
      trouble ? ` ${drone.name} ran into trouble and lost ${damage}% condition.` : ''
    }`,
  };
}
