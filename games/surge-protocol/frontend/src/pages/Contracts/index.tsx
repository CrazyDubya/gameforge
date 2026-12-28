/**
 * Contracts Page - Agreements with factions: so many deliveries in so many days
 */

import { useState } from 'preact/hooks';
import { Link } from 'wouter-preact';
import { Badge, Button, Card, Progress, Skeleton } from '@components/ui';
import { useDeals, useNow, type DealsState } from '@/hooks';
import type { Contract, PastContract } from '@/api/contractService';
import { formatAgo, formatDuration } from '@/utils/time';
import styles from './Contracts.module.css';

const yen = (n: number) => `¥${n.toLocaleString()}`;

export function Contracts() {
  const state = useDeals();
  const { deals, error, load } = state;

  if (!deals) {
    if (!error) return <Skeleton variant="card" height="400px" />;
    return (
      <Card variant="outlined" padding="lg">
        <p class={styles.bad}>{error}</p>
        <Button onClick={load}>Try again</Button>
      </Card>
    );
  }

  const running = deals.contracts.filter((c) => c.active);
  const offers = deals.contracts.filter((c) => !c.active).sort((a, b) => Number(!!a.problem) - Number(!!b.problem));
  return (
    <div class={styles.page}>
      <Link href="/missions" class={styles.back}>← Mission board</Link>
      <header class={styles.header}>
        <h1 class={styles.title}>Contracts</h1>
        <p class={styles.muted}>
          Promise a faction your time and they pay extra for it. Deliveries count by themselves. Two contracts at a time.
        </p>
      </header>
      {running.length > 0 && (
        <section>
          <h2 class={styles.section}>Signed</h2>
          <ul class={styles.grid}>
            {running.map((c) => <li key={c.code}><ContractCard contract={c} credits={deals.credits} state={state} /></li>)}
          </ul>
        </section>
      )}
      <section>
        <h2 class={styles.section}>On offer</h2>
        <ul class={styles.grid}>
          {offers.map((c) => <li key={c.code}><ContractCard contract={c} credits={deals.credits} state={state} /></li>)}
        </ul>
      </section>
      {deals.pastContracts.length > 0 && <Past contracts={deals.pastContracts} />}
    </div>
  );
}

function terms(c: Contract): string {
  const kind = c.perfect ? 'undamaged deliveries' : 'deliveries';
  const who = c.forIssuer ? `for ${c.issuer.name}` : 'for anyone';
  return `${c.deliveries} ${kind} ${who} in ${c.days} days`;
}

function ContractCard({ contract: c, credits, state }: { contract: Contract; credits: number; state: DealsState }) {
  const now = useNow(30_000);
  const [isSure, setSure] = useState(false);
  const { active } = c;
  return (
    <article class={`${styles.card} ${active ? styles.active : ''} ${c.problem ? styles.locked : ''}`}>
      <div class={styles.cardHead}>
        <h3 class={styles.name}>{c.name}</h3>
        {active && <Badge size="xs" variant="warning">{formatDuration(Date.parse(active.endsAt) - now)} left</Badge>}
      </div>
      <Link href={`/factions/${c.issuer.id}`} class={styles.issuer}>{c.issuer.name}</Link>
      <p class={styles.muted}>{c.about}</p>
      <p class={styles.terms}>{terms(c)}</p>
      {active && (
        <div class={styles.progress}>
          <Progress value={active.value} max={c.deliveries} size="sm" class={styles.bar} />
          <span>{active.value} / {c.deliveries}</span>
        </div>
      )}
      <dl class={styles.facts}>
        <dt>Pays</dt>
        <dd class={styles.good}>{yen(c.reward.credits)} · {c.reward.xp} XP · +{c.reward.standing} standing</dd>
        {c.payBonus > 0 && (
          <>
            <dt>Meanwhile</dt>
            <dd class={styles.good}>+{Math.round(c.payBonus * 100)}% pay on their jobs</dd>
          </>
        )}
        <dt>If you fail</dt>
        <dd class={styles.bad}>−{yen(c.penalty.credits)} · −{c.penalty.standing} standing</dd>
        {c.rivals.length > 0 && (
          <>
            <dt>Broken by</dt>
            <dd class={styles.bad}>any delivery for {c.rivals.map((r) => r.name).join(' or ')}</dd>
          </>
        )}
      </dl>
      <div class={styles.actions}>
        {!active ? (
          <Button size="sm" disabled={state.isBusy || !!c.problem} aria-label={`Sign ${c.name}`} onClick={() => state.sign(c.code)}>
            Sign
          </Button>
        ) : isSure ? (
          <>
            <Button size="sm" variant="danger" disabled={state.isBusy} onClick={() => state.quit(c.code)}>
              Pay {yen(c.penalty.credits)} and quit
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSure(false)}>Keep it</Button>
          </>
        ) : (
          <Button
            size="sm" variant="ghost" disabled={credits < c.penalty.credits} aria-label={`Quit ${c.name}`}
            onClick={() => setSure(true)}
          >
            {credits < c.penalty.credits ? `Quitting costs ${yen(c.penalty.credits)}` : 'Quit'}
          </Button>
        )}
        {c.problem && <span class={styles.muted}>{c.problem}</span>}
      </div>
    </article>
  );
}

const OUTCOMES: Record<PastContract['status'], string> = {
  DONE: 'fulfilled',
  BROKEN: 'broken',
  EXPIRED: 'ran out of time',
  QUIT: 'you quit',
};

function Past({ contracts }: { contracts: PastContract[] }) {
  const now = useNow(30_000);
  return (
    <section>
      <h2 class={styles.section}>Settled</h2>
      <ul class={styles.past}>
        {contracts.map((c) => (
          <li key={c.id}>
            <strong>{c.name}</strong>
            <span class={styles.muted}>{OUTCOMES[c.status]}, {formatAgo(c.endedAt, now)}</span>
            <span class={c.credits < 0 ? styles.bad : styles.good}>{c.credits < 0 ? '−' : '+'}{yen(Math.abs(c.credits))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
