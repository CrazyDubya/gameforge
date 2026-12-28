/** Your record: deliveries and money per day, your best jobs, and the weather you rode in. */

import { useState } from 'preact/hooks';
import { Button, Card, Skeleton } from '@components/ui';
import { useRecord } from '@/hooks';
import { RECORD_DAYS, type RecordDay, type RecordDays } from '@/api/recordService';
import { ENTRY_LABELS } from '@/utils/ledger';
import styles from './Record.module.css';

const yen = (n: number) => `¥${n.toLocaleString()}`;
const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');
const dayName = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });

const MEASURES = {
  delivered: { label: 'Deliveries', show: (n: number) => n.toLocaleString() },
  income: { label: 'Money in', show: yen },
  spent: { label: 'Money out', show: yen },
} as const;
type Measure = keyof typeof MEASURES;

export function CourierRecord() {
  const [days, setDays] = useState<RecordDays>(14);
  const [measure, setMeasure] = useState<Measure>('delivered');
  const { record, error, load } = useRecord(days);

  if (!record) {
    if (!error) return <Skeleton variant="card" height="400px" />;
    return (
      <Card variant="outlined" padding="lg">
        <p class={styles.muted}>{error}</p>
        <Button size="sm" onClick={load}>Try again</Button>
      </Card>
    );
  }

  const total = (key: Exclude<keyof RecordDay, 'day'>) => record.days.reduce((sum, d) => sum + d[key], 0);
  const delivered = total('delivered');
  return (
    <div class={styles.record}>
      <div class={styles.filters}>
        <Choice label="Days" options={RECORD_DAYS.map((d) => ({ id: d, label: `${d} days` }))} value={days} onChange={setDays} />
        <Choice
          label="Show"
          options={(Object.keys(MEASURES) as Measure[]).map((id) => ({ id, label: MEASURES[id].label }))}
          value={measure}
          onChange={setMeasure}
        />
      </div>

      <dl class={styles.totals}>
        <div><dt>Delivered</dt><dd>{delivered}</dd></div>
        <div><dt>Success</dt><dd>{share(delivered, delivered + total('failed'))}</dd></div>
        <div><dt>Money in</dt><dd>{yen(total('income'))}</dd></div>
        <div><dt>Money out</dt><dd>{yen(total('spent'))}</dd></div>
      </dl>

      <Card variant="outlined" padding="md">
        <h2 class={styles.heading}>{MEASURES[measure].label} per day</h2>
        <DayChart days={record.days} measure={measure} />
        <details class={styles.details}>
          <summary>Show as a table</summary>
          <div class={styles.scroll}>
            <table class={styles.table}>
              <thead><tr><th>Day</th><th>Delivered</th><th>Failed</th><th>In</th><th>Out</th></tr></thead>
              <tbody>
                {[...record.days].reverse().map((d) => (
                  <tr key={d.day}>
                    <th scope="row">{dayName(d.day)}</th>
                    <td>{d.delivered}</td><td>{d.failed}</td><td>{yen(d.income)}</td><td>{yen(d.spent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>

      <div class={styles.columns}>
        <Card variant="outlined" padding="md">
          <h2 class={styles.heading}>Where the money went</h2>
          <Rows
            head={['', 'In', 'Out']}
            rows={record.money.map((m) => [ENTRY_LABELS[m.type] ?? m.type, m.income ? yen(m.income) : '–', m.spent ? yen(m.spent) : '–'])}
            empty="No credits in or out in these days."
          />
        </Card>
        <Card variant="outlined" padding="md">
          <h2 class={styles.heading}>Best paid jobs</h2>
          <Rows
            head={['', 'Delivered', 'Paid']}
            rows={record.jobs.map((j) => [j.name, `${j.delivered} of ${j.tries}`, yen(j.pay)])}
            empty="No jobs in these days."
          />
        </Card>
        <Card variant="outlined" padding="md">
          <h2 class={styles.heading}>The weather you rode in</h2>
          <Rows
            head={['', 'Delivered', 'Success']}
            rows={record.weather.map((w) => [w.name, `${w.delivered} of ${w.tries}`, share(w.delivered, w.tries)])}
            empty="No jobs in these days."
          />
        </Card>
      </div>
      <p class={styles.muted}>Days start at midnight UTC.</p>
    </div>
  );
}

function DayChart({ days, measure }: { days: RecordDay[]; measure: Measure }) {
  const { label, show } = MEASURES[measure];
  const [selected, setSelected] = useState<string | null>(null);
  const max = Math.max(...days.map((d) => d[measure]));
  if (max === 0) return <p class={styles.muted}>Nothing in these days.</p>;

  const day = days.find((d) => d.day === selected);
  return (
    <div class={styles.chart}>
      <p class={styles.reading} aria-live="polite">
        {day ? <><strong>{show(day[measure])}</strong> on {dayName(day.day)}</> : <>Most in a day: <strong>{show(max)}</strong></>}
      </p>
      <div class={styles.plot} onMouseLeave={() => setSelected(null)}>
        {days.map((d) => (
          <button
            key={d.day}
            type="button"
            class={`${styles.day} ${d.day === selected ? styles.selected : ''}`}
            aria-label={`${dayName(d.day)}, ${label}: ${show(d[measure])}`}
            onMouseEnter={() => setSelected(d.day)}
            onFocus={() => setSelected(d.day)}
            onClick={() => setSelected(d.day)}
          >
            {d[measure] > 0 && <span class={styles.column} style={{ height: `${(d[measure] / max) * 100}%` }} />}
          </button>
        ))}
      </div>
      <div class={styles.axis}>
        <span>{dayName(days[0].day)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

function Rows({ head, rows, empty }: { head: string[]; rows: string[][]; empty: string }) {
  if (rows.length === 0) return <p class={styles.muted}>{empty}</p>;
  return (
    <table class={styles.table}>
      <thead><tr>{head.map((h, i) => (i ? <th key={h}>{h}</th> : <td key="corner" />))}</tr></thead>
      <tbody>
        {rows.map(([name, ...cells]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            {cells.map((cell, i) => <td key={head[i + 1]}>{cell}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface ChoiceProps<T> {
  label: string;
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}

function Choice<T extends string | number>({ label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div class={styles.choice} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}
