/**
 * Surge Protocol - Signing, settling and quitting contracts
 *
 * The rules are in src/game/contracts.ts. A contract is settled the first time
 * someone looks after it was decided: when a mission ends, or on the page.
 */

import { nanoid } from 'nanoid';
import { reputationStatement, xpStatement } from '../../db';
import { moneyStatements, type Guard } from '../../db/money';
import {
  breaks, conflict, findContract, judge, MAX_CONTRACTS,
  type Contract, type ContractStatus, type Delivery,
} from '../../game/contracts';

export class DealError extends Error {
  constructor(public code: string, message: string, public status: 400 | 404 | 409 = 400) {
    super(message);
  }
}

/** Something that happened to a contract or loan, to tell the player */
export interface Note {
  good: boolean;
  text: string;
}

export const yen = (n: number) => `¥${n.toLocaleString('en-US')}`;

export interface ActiveContract {
  id: string;
  code: string;
  contract: Contract;
  signedAt: string;
  endsAt: string;
  status: ContractStatus;
  value: number;
}

/** Contracts that are not settled yet, and where each one stands. */
export async function getActiveContracts(db: D1Database, characterId: string): Promise<ActiveContract[]> {
  const [rows, runs] = await Promise.all([
    db
      .prepare(
        `SELECT id, contract, signed_at, ends_at FROM courier_contracts
         WHERE character_id = ? AND status = 'ACTIVE' ORDER BY signed_at`
      )
      .bind(characterId)
      .all<{ id: string; contract: string; signed_at: string; ends_at: string }>(),
    // Only a delivery that fully succeeded raises the rating
    db
      .prepare(
        `SELECT d.source_faction_id AS faction, COALESCE(m.cargo_current_condition, 100) >= 100 AS perfect, m.completed_at AS at
         FROM character_missions m JOIN mission_definitions d ON d.id = m.mission_definition_id
         WHERE m.character_id = ? AND m.status = 'COMPLETED' AND m.rating_change > 0
           AND m.completed_at >= (SELECT MIN(signed_at) FROM courier_contracts WHERE character_id = ? AND status = 'ACTIVE')
         ORDER BY m.completed_at`
      )
      .bind(characterId, characterId)
      .all<{ faction: string | null; perfect: number; at: string }>(),
  ]);
  const deliveries = runs.results.map(
    (r): Delivery => ({ factionId: r.faction, perfect: r.perfect === 1, at: r.at })
  );
  const now = new Date().toISOString();
  return rows.results.flatMap((r) => {
    const contract = findContract(r.contract);
    if (!contract) return [];
    const term = { signedAt: r.signed_at, endsAt: r.ends_at };
    return [{ id: r.id, code: r.contract, contract, ...term, ...judge(contract, term, deliveries, now) }];
  });
}

/** Extra pay on a faction's jobs from the contracts that run. */
export const contractBonus = (active: ActiveContract[], factionId: string | null) =>
  active
    .filter((a) => a.status === 'ACTIVE' && a.contract.issuer === factionId)
    .reduce((sum, a) => sum + a.contract.payBonus, 0);

/** What a faction's job does to the contracts that run. */
export function contractNote(active: ActiveContract[], factionId: string | null): Note | null {
  const running = active.filter((a) => a.status === 'ACTIVE');
  const broken = running.find((a) => breaks(a.contract, factionId));
  if (broken) return { good: false, text: `Breaks your contract “${broken.contract.name}”.` };
  const helped = running.filter((a) => !a.contract.forIssuer || a.contract.issuer === factionId);
  if (helped.length === 0) return null;
  return {
    good: true,
    text: `Counts for ${helped.map((a) => `“${a.contract.name}” (${a.value}/${a.contract.deliveries})`).join(' and ')}.`,
  };
}

/** Pay out or fine every contract that is decided. */
export async function settleContracts(db: D1Database, characterId: string): Promise<Note[]> {
  const notes: Note[] = [];
  for (const active of await getActiveContracts(db, characterId)) {
    if (active.status === 'ACTIVE') continue;
    const change = await close(db, characterId, active, active.status);
    if (change === null) continue; // Another request did it
    const { contract } = active;
    notes.push(
      active.status === 'DONE'
        ? { good: true, text: `Contract “${contract.name}” fulfilled: +${yen(change)}, +${contract.reward.xp} XP.` }
        : {
            good: false,
            text: `Contract “${contract.name}” ${active.status === 'BROKEN' ? 'broken' : 'ran out'}: −${yen(-change)}, −${contract.penalty.standing} standing.`,
          }
    );
  }
  return notes;
}

/** End a contract. Returns the credits that moved, or null if it had already ended. */
async function close(
  db: D1Database, characterId: string, active: ActiveContract, status: Exclude<ContractStatus, 'ACTIVE'> | 'QUIT'
): Promise<number | null> {
  const { contract } = active;
  const done = status === 'DONE';
  // Who has less than the penalty pays what they have. Quitting needs all of it.
  const change = done ? contract.reward.credits : -Math.min(contract.penalty.credits, await getCredits(db, characterId));
  const claim = nanoid();
  const mine: Guard = { sql: 'EXISTS (SELECT 1 FROM courier_contracts WHERE id = ? AND claim = ?)', params: [active.id, claim] };

  const [closed] = await db.batch([
    db
      .prepare(
        `UPDATE courier_contracts SET status = ?, ended_at = ?, credits = ?, claim = ?
         WHERE id = ? AND status = 'ACTIVE'
           AND COALESCE((SELECT primary_currency_balance FROM character_finances WHERE character_id = ?), 0) + ? >= 0`
      )
      .bind(status, new Date().toISOString(), change, claim, active.id, characterId, change),
    ...moneyStatements(db, { characterId, type: 'CONTRACT', change, description: `Contract: ${contract.name}` }, mine),
    ...(done ? [xpStatement(db, characterId, contract.reward.xp, mine)] : []),
    reputationStatement(
      db, characterId, contract.issuer, done ? contract.reward.standing : -contract.penalty.standing,
      mine as { sql: string; params: string[] }
    ),
  ]);
  return closed!.meta.changes > 0 ? change : null;
}

export async function getCredits(db: D1Database, characterId: string): Promise<number> {
  const row = await db
    .prepare('SELECT primary_currency_balance AS credits FROM character_finances WHERE character_id = ?')
    .bind(characterId)
    .first<{ credits: number }>();
  return Math.max(0, row?.credits ?? 0);
}

export interface Me {
  tier: number;
  credits: number;
  /** Faction id to standing */
  standings: Map<string, number>;
  factions: Map<string, string>;
}

/** Why a contract cannot be signed now, or null. */
function problem(code: string, contract: Contract, me: Me, active: ActiveContract[], endedToday: Set<string>): string | null {
  const name = me.factions.get(contract.issuer) ?? contract.issuer;
  if (me.tier < contract.minTier) return `Needs Tier ${contract.minTier}`;
  const standing = me.standings.get(contract.issuer) ?? 0;
  if (standing < contract.minStanding) return `Needs ${contract.minStanding} standing with ${name}. You have ${standing}.`;
  if (endedToday.has(code)) return 'They want to see you tomorrow, not today.';
  const clash = active.find((a) => conflict(a.contract, contract));
  if (clash) return `Does not go together with “${clash.contract.name}”`;
  if (active.length >= MAX_CONTRACTS) return `You can run ${MAX_CONTRACTS} contracts at a time`;
  return null;
}

const getEndedToday = async (db: D1Database, characterId: string) =>
  new Set(
    (
      await db
        .prepare('SELECT contract FROM courier_contracts WHERE character_id = ? AND ended_at >= ?')
        .bind(characterId, new Date().toISOString().slice(0, 10))
        .all<{ contract: string }>()
    ).results.map((r) => r.contract)
  );

export async function describeContracts(db: D1Database, characterId: string, me: Me, codes: string[]) {
  const [active, endedToday, past] = await Promise.all([
    getActiveContracts(db, characterId),
    getEndedToday(db, characterId),
    db
      .prepare(
        `SELECT id, contract, status, credits, ended_at AS endedAt FROM courier_contracts
         WHERE character_id = ? AND status <> 'ACTIVE' ORDER BY ended_at DESC LIMIT 5`
      )
      .bind(characterId)
      .all<{ id: string; contract: string; status: string; credits: number; endedAt: string }>(),
  ]);
  const faction = (id: string) => ({ id, name: me.factions.get(id) ?? id });
  return {
    contracts: codes.map((code) => {
      const contract = findContract(code)!;
      const mine = active.find((a) => a.code === code);
      return {
        code,
        name: contract.name,
        issuer: faction(contract.issuer),
        about: contract.about,
        days: contract.days,
        deliveries: contract.deliveries,
        forIssuer: contract.forIssuer,
        perfect: contract.perfect,
        rivals: contract.rivals.map(faction),
        payBonus: contract.payBonus,
        reward: contract.reward,
        penalty: contract.penalty,
        active: mine ? { value: mine.value, endsAt: mine.endsAt } : null,
        problem: mine ? null : problem(code, contract, me, active, endedToday),
      };
    }),
    pastContracts: past.results.map(({ contract, ...rest }) => ({ ...rest, name: findContract(contract)?.name ?? contract })),
  };
}

export async function sign(db: D1Database, characterId: string, me: Me, code: string): Promise<Note> {
  const contract = findContract(code);
  if (!contract) throw new DealError('NOT_FOUND', 'There is no such contract', 404);
  const active = await getActiveContracts(db, characterId);
  if (active.some((a) => a.code === code)) throw new DealError('ALREADY_SIGNED', 'You already signed that', 409);
  const reason = problem(code, contract, me, active, await getEndedToday(db, characterId));
  if (reason) throw new DealError('NOT_ALLOWED', reason);

  const now = Date.now();
  const { meta } = await db
    .prepare(
      `INSERT INTO courier_contracts (id, character_id, contract, signed_at, ends_at)
       SELECT ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM courier_contracts WHERE character_id = ? AND status = 'ACTIVE') = ?
       ON CONFLICT DO NOTHING`
    )
    .bind(
      nanoid(), characterId, code, new Date(now).toISOString(), new Date(now + contract.days * 86_400_000).toISOString(),
      characterId, active.length
    )
    .run();
  if (meta.changes === 0) throw new DealError('CHANGED', 'Your contracts just changed. Try again.', 409);
  return { good: true, text: `Signed “${contract.name}”. ${contract.deliveries} deliveries, ${contract.days} days.` };
}

export async function quit(db: D1Database, characterId: string, code: string): Promise<Note> {
  const active = (await getActiveContracts(db, characterId)).find((a) => a.code === code && a.status === 'ACTIVE');
  if (!active) throw new DealError('NOT_FOUND', 'You are not under that contract', 404);
  const { credits, standing } = active.contract.penalty;
  if ((await getCredits(db, characterId)) < credits) {
    throw new DealError('INSUFFICIENT_FUNDS', `Getting out costs ${yen(credits)}`);
  }
  if ((await close(db, characterId, active, 'QUIT')) === null) {
    throw new DealError('CHANGED', 'That contract just changed. Try again.', 409);
  }
  return { good: false, text: `You quit “${active.contract.name}”: −${yen(credits)}, −${standing} standing.` };
}
