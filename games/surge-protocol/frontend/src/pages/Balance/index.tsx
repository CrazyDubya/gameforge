/** Balance Page - What players do next to what the numbers should do. For operators. */

import { Fragment, type ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Button, Card, Skeleton } from '@components/ui';
import { useBalance } from '@/hooks';
import { BALANCE_DAYS, type BalanceDays, type BalanceReport, type Checks } from '@/api/balanceService';
import { ENTRY_LABELS } from '@/utils/ledger';
import { Choice, Rows } from '../Achievements/Record';
import record from '../Achievements/Record.module.css';
import styles from './Balance.module.css';

const yen = (n: number | null | undefined) => (n == null ? '–' : `${n < 0 ? '−' : ''}¥${Math.abs(n).toLocaleString()}`);
const percent = (share: number | null | undefined) => (share == null ? '–' : `${Math.round(share * 100)}%`);
const share = (part: number, whole: number) => percent(whole ? part / whole : null);
const round = (n: number | undefined) => (n === undefined ? '–' : n.toLocaleString(undefined, { maximumFractionDigits: 1 }));
const skillName = (code: string) => code.charAt(0) + code.slice(1).toLowerCase();

export function Balance() {
  const [days, setDays] = useState<BalanceDays>(30);
  const { report, error, load } = useBalance(days);
  return (
    <div class={record.record}>
      <header>
        <h1 class={record.heading}>Balance</h1>
        <p class={styles.intro}>
          What players do, next to what the numbers should do for a courier who spreads their points and takes every daily
          job. With few tries, a difference can be luck.
        </p>
      </header>
      {report ? (
        <>
          <Choice label="Days" options={BALANCE_DAYS.map((d) => ({ id: d, label: `${d} days` }))} value={days} onChange={setDays} />
          <Report report={report} />
        </>
      ) : error ? (
        <Card variant="outlined" padding="lg">
          <p class={record.muted}>{error}</p>
          <Button size="sm" onClick={load}>Try again</Button>
        </Card>
      ) : (
        <Skeleton variant="card" height="400px" />
      )}
    </div>
  );
}

function Report({ report }: { report: BalanceReport }) {
  const { tiers, checks } = report;
  return (
    <>
      <Section title="Daily jobs, by tier">
        <Rows
          head={['Tier', 'Runs', 'Delivered', 'Pay', 'should be', 'Cargo left', 'should be', 'Undamaged', 'should be']}
          rows={tiers.map(({ expected: e, jobs: j }) => [
            String(e.tier), String(j?.runs ?? 0), percent(j?.delivered), yen(j?.pay), yen(e.payPerJob),
            j?.cargo == null ? '–' : `${Math.round(j.cargo)}%`, `${Math.round(e.cargo)}%`, percent(j?.perfect), percent(e.perfect),
          ])}
          empty=""
        />
      </Section>

      <Card variant="outlined" padding="md">
        <h2 class={record.heading}>Skill checks passed</h2>
        {checks.byTier.length + checks.bySkill.length === 0 ? (
          <p class={record.muted}>No checks in these days.</p>
        ) : (
          <>
            <p class={styles.key}>
              <span class={styles.keyBar}>Passed</span>
              <span class={styles.keyMark}>What their odds promised</span>
            </p>
            <div class={styles.checks}>
              <h3>By tier</h3>
              {checks.byTier.map((c) => <CheckBar key={c.tier} name={`Tier ${c.tier}`} checks={c} />)}
              <h3>By skill</h3>
              {checks.bySkill.map((c) => <CheckBar key={c.skill} name={skillName(c.skill)} checks={c} />)}
            </div>
          </>
        )}
      </Card>

      <Section title="How fast couriers rise, and what they have">
        <Rows
          head={['Tier', 'Got there', 'after days', 'and missions', 'Daily jobs to the next', 'Are there now', 'Hold', 'Earned', 'Spent']}
          rows={tiers.map(({ expected: e, reached: r, wealth: w }) => [
            String(e.tier), String(r?.couriers ?? 0), round(r?.days), round(r?.runs), String(e.jobsToNext ?? '–'),
            String(w?.couriers ?? 0), yen(w?.held), yen(w?.earned), yen(w?.spent),
          ])}
          empty=""
        />
      </Section>

      <Section title="Standing missions">
        <Rows
          head={['', 'From tier', 'Runs', 'Runs per courier', 'Delivered', 'Pay']}
          rows={report.missions.map((m) => [
            m.name, String(m.tier), String(m.runs), round(m.runs / m.couriers), share(m.delivered, m.runs), yen(m.pay),
          ])}
          empty="No missions in these days."
        />
      </Section>

      <Section title="Fights">
        <Rows
          head={['', 'Fights', 'Won', 'Lost', 'Fled', 'Rounds', 'Health lost']}
          rows={report.fights.map((f) => [
            `${f.name}${f.tier === null ? '' : `, at tier ${f.tier}`}`, String(f.fights), share(f.won, f.fights), share(f.lost, f.fights),
            share(f.fled, f.fights), round(f.rounds), String(f.healthLost),
          ])}
          empty="No fights in these days."
        />
      </Section>

      <Section title="Drone errands">
        <Rows
          head={['', 'Trips', 'Trouble', 'Profit after repairs']}
          rows={report.errands.map((e) => [`${e.name}, ${e.drone}`, String(e.trips), share(e.trouble, e.trips), yen(e.profit)])}
          empty="No errands in these days."
        />
      </Section>

      <div class={record.columns}>
        <Card variant="outlined" padding="md">
          <h2 class={record.heading}>Money in and out of the game</h2>
          <Rows
            head={['', 'In', 'Out']}
            rows={[
              ...report.money.map((m) => [ENTRY_LABELS[m.type] ?? m.type, m.income ? yen(m.income) : '–', m.spent ? yen(m.spent) : '–']),
              ...(report.money.length ? [['Together', yen(sum(report.money, 'income')), yen(sum(report.money, 'spent'))]] : []),
            ]}
            empty="No credits in or out in these days."
          />
        </Card>
        <Card variant="outlined" padding="md">
          <h2 class={record.heading}>Loans</h2>
          <Rows
            head={['', 'Taken', 'Amount', 'On time', 'Late']}
            rows={report.loans.map((l) => [l.name, String(l.taken), yen(l.borrowed), String(l.onTime), String(l.late)])}
            empty="No loans in these days."
          />
        </Card>
        <Card variant="outlined" padding="md">
          <h2 class={record.heading}>Contracts</h2>
          <Rows
            head={['', 'Signed', 'Done', 'Broken', 'Ran out']}
            rows={report.contracts.map((c) => [c.name, String(c.signed), String(c.done), String(c.broken), String(c.expired)])}
            empty="No contracts in these days."
          />
        </Card>
      </div>
    </>
  );
}

const sum = (rows: BalanceReport['money'], key: 'income' | 'spent') => rows.reduce((total, row) => total + row[key], 0);

/** Wide tables scroll by themselves on a phone. */
function Section({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <Card variant="outlined" padding="md">
      <h2 class={record.heading}>{title}</h2>
      <div class={styles.wide} tabIndex={0} role="group" aria-label={title}>{children}</div>
    </Card>
  );
}

function CheckBar({ name, checks: { tries, passed, expected } }: { name: string; checks: Checks }) {
  return (
    <Fragment>
      <span>{name}</span>
      <span class={styles.value}>
        {percent(passed)} <small>of {tries.toLocaleString()}, should be {percent(expected)}</small>
      </span>
      <span class={styles.track} aria-hidden="true">
        <span class={styles.bar} style={{ width: `${passed * 100}%` }} />
        <span class={styles.mark} style={{ left: `calc(${expected * 100}% - 1px)` }} />
      </span>
    </Fragment>
  );
}
