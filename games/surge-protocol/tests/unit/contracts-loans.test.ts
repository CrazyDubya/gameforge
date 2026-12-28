import { describe, expect, it } from 'vitest';
import { conflict, CONTRACTS, judge, type Contract } from '../../src/game/contracts';
import { addDays, LENDERS, limitOf, owed, trust, type Lender } from '../../src/game/loans';

const at = (hour: number) => new Date(Date.UTC(2026, 0, 1, hour)).toISOString();
const term = { signedAt: at(0), endsAt: at(72) };
const run = (factionId: string | null, hour: number, perfect = true) => ({ factionId, perfect, at: at(hour) });

describe('contracts', () => {
  const omni: Contract = CONTRACTS.PREFERRED_COURIER;

  it('counts only what the contract asks for', () => {
    const glass: Contract = CONTRACTS.GLASS_HANDS;
    const runs = [run('fact-trauma', 1), run('fact-trauma', 2, false), run('fact-union', 3), run(null, 4)];
    expect(judge(glass, term, runs, at(5))).toEqual({ status: 'ACTIVE', value: 1 });
    expect(judge(CONTRACTS.OPEN_ROAD, term, runs, at(5)).value).toBe(4);
  });

  it('ignores deliveries before it was signed and after it ended', () => {
    const night: Contract = CONTRACTS.NIGHT_SHIFT;
    const runs = [run('fact-union', -1), run('fact-union', 72), run('fact-union', 80)];
    expect(judge(night, term, runs, at(71))).toEqual({ status: 'ACTIVE', value: 0 });
    expect(judge(night, term, runs, at(72))).toEqual({ status: 'EXPIRED', value: 0 });
  });

  it('stays fulfilled when a rival comes after the last delivery, and breaks when before', () => {
    const six = [1, 2, 3, 4, 5, 6].map((h) => run('fact-omni', h));
    expect(judge(omni, term, [...six, run('fact-union', 7)], at(80)).status).toBe('DONE');
    expect(judge(omni, term, [run('fact-union', 0), ...six], at(8)).status).toBe('BROKEN');
  });

  it('never offers a contract that breaks itself, and knows which do not go together', () => {
    for (const c of Object.values<Contract>(CONTRACTS)) expect(c.rivals).not.toContain(c.issuer);
    expect(conflict(CONTRACTS.NIGHT_SHIFT, omni)).toBe(true);
    expect(conflict(CONTRACTS.NIGHT_SHIFT, CONTRACTS.OPEN_ROAD)).toBe(false);
  });
});

describe('loans', () => {
  const tigers: Lender = LENDERS.TIGERS;
  const loan = { borrowed: 200, fee: 50, paid: 0, dueOn: '2026-03-01', beatenOn: null };

  it('costs the fee until the day it is due', () => {
    expect(owed(tigers, loan, '2026-02-27')).toMatchObject({ total: 250, late: false, daysLeft: 2 });
    expect(owed(tigers, loan, '2026-03-01')).toMatchObject({ total: 250, late: false, daysLeft: 0 });
  });

  it('adds a charge a day when late, up to the amount borrowed', () => {
    expect(owed(tigers, loan, '2026-03-02')).toMatchObject({ total: 270, late: true, lateCharge: 20 });
    expect(owed(tigers, { ...loan, paid: 100 }, '2026-03-04').total).toBe(210);
    expect(owed(tigers, loan, '2027-01-01').total).toBe(450);
  });

  it('drops the charges for two days after the collectors were beaten', () => {
    const beaten = { ...loan, beatenOn: '2026-03-10' };
    expect(owed(tigers, beaten, '2026-03-12')).toMatchObject({ total: 250, late: false });
    expect(owed(tigers, beaten, '2026-03-13')).toMatchObject({ total: 270, late: true });
    expect(owed(tigers, { ...beaten, paid: 300 }, '2026-03-11').total).toBe(0);
  });

  it('trusts a courier more for paying on time', () => {
    expect([trust(0, 0), trust(3, 0), trust(20, 0), trust(0, 9)]).toEqual([0.5, 0.8, 1, 0.2]);
    expect(limitOf(LENDERS.UNION, 0.5)).toBe(200);
    expect(addDays('2026-02-27', 3)).toBe('2026-03-02');
  });
});
