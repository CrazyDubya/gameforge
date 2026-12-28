/**
 * Surge Protocol - Borrowing and paying back
 *
 * The rules are in src/game/loans.ts. A row holds what was borrowed and paid;
 * late charges are worked out from the dates.
 */

import { nanoid } from 'nanoid';
import { reputationStatement } from '../../db';
import { moneyStatements, type Guard } from '../../db/money';
import {
  addDays, ASK_DAYS, dayOf, findLender, LATE_STANDING, LENDERS, limitOf, MIN_LOAN, owed, REPAID_STANDING, trust,
  type Lender,
} from '../../game/loans';
import { rollSkillCheck, skillCheckOdds } from '../../game/mechanics/skillCheck';
import { startCollectionFight } from '../combat/fights';
import { checkBonus } from '../story/conversation';
import { DealError, getCredits, yen, type Me, type Note } from './contracts';

const today = () => dayOf(new Date().toISOString());
/** Asking for time is a matter of good arguments. */
const ASK_ATTRIBUTE = 'RSN';

interface OpenLoan {
  id: string;
  code: string;
  lender: Lender;
  borrowed: number;
  fee: number;
  paid: number;
  takenOn: string;
  asked: boolean;
  beatenOn: string | null;
  now: ReturnType<typeof owed>;
}

async function getOpenLoans(db: D1Database, characterId: string): Promise<OpenLoan[]> {
  const { results } = await db
    .prepare('SELECT * FROM courier_loans WHERE character_id = ? AND closed_on IS NULL ORDER BY due_on')
    .bind(characterId)
    .all<{ id: string; lender: string; borrowed: number; fee: number; paid: number; taken_on: string; due_on: string; asked: number }>();
  const day = today();
  return Promise.all(
    results.map(async (row) => {
      const lender = findLender(row.lender);
      if (!lender) throw new Error(`Loan ${row.id} names an unknown lender: ${row.lender}`);
      const beatenOn =
        lender.collectors && row.due_on < day
          ? (await db
              .prepare(
                `SELECT MIN(substr(ended_at, 1, 10)) AS day FROM combat_instances
                 WHERE character_id = ? AND encounter_id = ? AND outcome = 'VICTORY' AND substr(ended_at, 1, 10) > ?`
              )
              .bind(characterId, lender.collectors.encounter, row.due_on)
              .first<{ day: string | null }>())?.day ?? null
          : null;
      const { borrowed, fee, paid } = row;
      return {
        id: row.id, code: row.lender, lender, borrowed, fee, paid, takenOn: row.taken_on, asked: row.asked === 1, beatenOn,
        now: owed(lender, { borrowed, fee, paid, dueOn: row.due_on, beatenOn }, day),
      };
    })
  );
}

async function getTrust(db: D1Database, characterId: string): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(CASE WHEN was_late = 0 AND closed_on > taken_on THEN 1 END) AS on_time,
              COUNT(CASE WHEN was_late = 1 THEN 1 END) AS late
       FROM courier_loans WHERE character_id = ? AND closed_on IS NOT NULL`
    )
    .bind(characterId)
    .first<{ on_time: number; late: number }>();
  return trust(row?.on_time ?? 0, row?.late ?? 0);
}

/** Why a lender says no, or null. */
function problem(code: string, lender: Lender, me: Me, open: OpenLoan[]): string | null {
  if (me.tier < lender.minTier) return `Needs Tier ${lender.minTier}`;
  if (open.some((l) => l.now.late)) return 'Nobody lends to a courier who is late with a loan';
  if (lender.faction) {
    const standing = me.standings.get(lender.faction) ?? 0;
    if (standing < lender.minStanding) {
      return `Needs ${lender.minStanding} standing with ${me.factions.get(lender.faction)}. You have ${standing}.`;
    }
  }
  if (open.some((l) => l.code === code)) return 'Pay back what you owe them first';
  return null;
}

export async function describeLoans(db: D1Database, characterId: string, me: Me) {
  const [open, name, reason] = await Promise.all([
    getOpenLoans(db, characterId),
    getTrust(db, characterId),
    checkBonus(db, characterId, ASK_ATTRIBUTE),
  ]);
  return {
    trust: name,
    loans: open.map((l) => ({
      id: l.id,
      name: l.lender.name,
      borrowed: l.borrowed,
      fee: l.fee,
      paid: l.paid,
      lateCharge: l.now.lateCharge,
      owed: l.now.total,
      dueOn: l.now.dueOn,
      daysLeft: l.now.daysLeft,
      late: l.now.late,
      lateFee: Math.ceil(l.borrowed * l.lender.lateFee),
      cut: l.lender.cut,
      askChance: l.asked || l.now.late ? null : skillCheckOdds(reason.bonus, l.lender.askDifficulty),
      collectors: l.now.late && !l.beatenOn ? (l.lender.collectors?.name ?? null) : null,
    })),
    lenders: Object.entries<Lender>(LENDERS).map(([code, lender]) => ({
      code,
      name: lender.name,
      about: lender.about,
      min: MIN_LOAN,
      limit: limitOf(lender, name),
      fee: lender.fee,
      days: lender.days,
      lateFee: lender.lateFee,
      cut: lender.cut,
      collectors: lender.collectors?.name ?? null,
      problem: problem(code, lender, me, open),
    })),
  };
}

export async function borrow(db: D1Database, characterId: string, me: Me, code: string, amount: number): Promise<Note> {
  const lender = findLender(code);
  if (!lender) throw new DealError('NOT_FOUND', 'There is no such lender', 404);
  const [open, name] = await Promise.all([getOpenLoans(db, characterId), getTrust(db, characterId)]);
  const reason = problem(code, lender, me, open);
  if (reason) throw new DealError('NOT_ALLOWED', reason);
  const limit = limitOf(lender, name);
  if (amount < MIN_LOAN || amount > limit) {
    throw new DealError('BAD_AMOUNT', `They lend you between ${yen(MIN_LOAN)} and ${yen(limit)}`);
  }

  const id = nanoid();
  const day = today();
  const fee = Math.ceil(amount * lender.fee);
  const mine: Guard = { sql: 'EXISTS (SELECT 1 FROM courier_loans WHERE id = ?)', params: [id] };
  const [taken] = await db.batch([
    db
      .prepare(
        `INSERT INTO courier_loans (id, character_id, lender, borrowed, fee, taken_on, due_on)
         VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`
      )
      .bind(id, characterId, code, amount, fee, day, addDays(day, lender.days)),
    ...moneyStatements(db, { characterId, type: 'LOAN', change: amount, description: lender.name }, mine),
    ...(lender.corporate
      ? [
          db
            .prepare(`INSERT OR IGNORE INTO character_flags (character_id, flag) SELECT ?, 'CORPO_LOAN' WHERE ${mine.sql}`)
            .bind(characterId, ...mine.params),
        ]
      : []),
  ]);
  if (taken!.meta.changes === 0) throw new DealError('CHANGED', 'You already owe them', 409);
  return { good: true, text: `${yen(amount)} from ${lender.name}. ${yen(amount + fee)} back by ${addDays(day, lender.days)}.` };
}

/** Pay a loan down. Returns what was paid, or null if it changed in the meantime. */
async function payDown(db: D1Database, characterId: string, loan: OpenLoan, amount: number, how: string): Promise<boolean> {
  const claim = nanoid();
  const mine: Guard = { sql: 'EXISTS (SELECT 1 FROM courier_loans WHERE id = ? AND claim = ?)', params: [loan.id, claim] };
  const day = today();
  const closes = amount >= loan.now.total;
  const standing = !closes || !loan.lender.faction ? 0
    : loan.now.late || loan.beatenOn ? LATE_STANDING
    : day > loan.takenOn ? REPAID_STANDING
    : 0;
  const [paid] = await db.batch([
    db
      .prepare(
        `UPDATE courier_loans SET paid = paid + ?, claim = ?, closed_on = ?, was_late = ?
         WHERE id = ? AND closed_on IS NULL AND paid = ?
           AND COALESCE((SELECT primary_currency_balance FROM character_finances WHERE character_id = ?), 0) >= ?`
      )
      .bind(
        amount, claim, closes ? day : null, loan.now.late || loan.beatenOn ? 1 : 0, loan.id, loan.paid, characterId, amount
      ),
    ...moneyStatements(db, { characterId, type: 'DEBT_PAYMENT', change: -amount, description: how }, mine),
    ...(standing !== 0
      ? [reputationStatement(db, characterId, loan.lender.faction!, standing, mine as { sql: string; params: string[] })]
      : []),
  ]);
  return paid!.meta.changes > 0;
}

async function findLoan(db: D1Database, characterId: string, id: string): Promise<OpenLoan> {
  const loan = (await getOpenLoans(db, characterId)).find((l) => l.id === id);
  if (!loan) throw new DealError('NOT_FOUND', 'You do not owe that', 404);
  return loan;
}

const changed = () => new DealError('CHANGED', 'That loan just changed. Try again.', 409);

export async function pay(db: D1Database, characterId: string, id: string, amount: number): Promise<Note> {
  const loan = await findLoan(db, characterId, id);
  const paid = Math.min(amount, loan.now.total);
  if ((await getCredits(db, characterId)) < paid) throw new DealError('INSUFFICIENT_FUNDS', `You do not have ${yen(paid)}`);
  if (!(await payDown(db, characterId, loan, paid, loan.lender.name))) throw changed();
  const left = loan.now.total - paid;
  return {
    good: true,
    text: left > 0 ? `Paid ${yen(paid)}. ${yen(left)} to go.` : `${loan.lender.name} is paid back.`,
  };
}

/** Ask for more time. Once per loan, and only before it is late. */
export async function askForTime(db: D1Database, characterId: string, id: string): Promise<Note> {
  const loan = await findLoan(db, characterId, id);
  if (loan.now.late) throw new DealError('TOO_LATE', 'You should have asked before it was late');
  if (loan.asked) throw new DealError('ALREADY_ASKED', 'You already asked');
  const { bonus } = await checkBonus(db, characterId, ASK_ATTRIBUTE);
  const difficulty = loan.lender.askDifficulty;
  const { total, success } = rollSkillCheck(bonus, difficulty);
  const { meta } = await db
    .prepare('UPDATE courier_loans SET asked = 1, due_on = ? WHERE id = ? AND asked = 0 AND closed_on IS NULL')
    .bind(success ? addDays(loan.now.dueOn, ASK_DAYS) : loan.now.dueOn, id)
    .run();
  if (meta.changes === 0) throw changed();
  const roll = `Reason: ${total} against ${difficulty}.`;
  return success
    ? { good: true, text: `${roll} You have ${ASK_DAYS} more days.` }
    : { good: false, text: `${roll} The date stands.` };
}

/** Meet the collectors. Winning drops the late charges and buys time, once per loan. */
export async function faceCollectors(db: D1Database, characterId: string, id: string) {
  const loan = await findLoan(db, characterId, id);
  if (!loan.lender.collectors || !loan.now.late || loan.beatenOn) {
    throw new DealError('NOBODY_WAITS', 'Nobody is waiting for you');
  }
  return startCollectionFight(db, characterId, loan.lender.collectors.encounter);
}

/** Lenders who wait for their money take a share of a delivery's pay. */
export async function takeCuts(db: D1Database, characterId: string, pay: number): Promise<Note[]> {
  const notes: Note[] = [];
  let left = pay;
  for (const loan of await getOpenLoans(db, characterId)) {
    const cut = Math.min(Math.floor(pay * loan.lender.cut), loan.now.total, left);
    if (!loan.now.late || cut <= 0) continue;
    if (!(await payDown(db, characterId, loan, cut, `${loan.lender.name}: their cut`))) continue;
    left -= cut;
    const rest = loan.now.total - cut;
    notes.push({
      good: rest === 0,
      text: `${loan.lender.name} took ${yen(cut)}. ${rest > 0 ? `You still owe ${yen(rest)}.` : 'You are even.'}`,
    });
  }
  return notes;
}
