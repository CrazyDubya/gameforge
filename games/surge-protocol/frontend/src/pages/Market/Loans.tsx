/** Loans tab - What you owe, and who lends */

import { useState } from 'preact/hooks';
import { Badge, Button, Card, Skeleton } from '@components/ui';
import { useDeals, type DealsState } from '@/hooks';
import type { Lender, Loan } from '@/api/contractService';
import styles from './Market.module.css';

const yen = (n: number) => `¥${n.toLocaleString()}`;
const percent = (share: number) => `${Math.round(share * 100)}%`;
const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

export function Loans({ onChange }: { onChange: () => void }) {
  const state = useDeals();
  const { deals, error, load } = state;
  if (!deals) {
    if (!error) return <Skeleton variant="card" height="300px" />;
    return (
      <Card variant="outlined" padding="md">
        <p class={styles.error}>{error}</p>
        <Button size="sm" onClick={load}>Try again</Button>
      </Card>
    );
  }
  // The balance in the header belongs to the market
  const then = (action: Promise<void>) => action.then(onChange);
  return (
    <div class={styles.loans}>
      {deals.loans.map((loan) => (
        <LoanCard key={loan.id} loan={loan} credits={deals.credits} state={state} then={then} />
      ))}
      <p class={styles.muted}>
        Your name is good for {percent(deals.trust)} of what a lender has. Pay back on time and it grows; pay late and it shrinks.
      </p>
      <div class={styles.lenders}>
        {deals.lenders.map((lender) => <LenderCard key={lender.code} lender={lender} busy={state.isBusy} onBorrow={(amount) => then(state.borrow(lender.code, amount))} />)}
      </div>
    </div>
  );
}

interface AmountProps {
  id: string;
  label: string;
  value: string;
  min: number;
  max: number;
  onInput: (value: string) => void;
}

function Amount({ id, label, value, min, max, onInput }: AmountProps) {
  return (
    <>
      <label class={styles.srOnly} for={id}>{label}</label>
      <input
        id={id} class={styles.amount} type="number" inputMode="numeric" min={min} max={max} step={1} value={value}
        onInput={(e) => onInput(e.currentTarget.value)}
      />
    </>
  );
}

const parse = (value: string, min: number, max: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

interface LoanProps {
  loan: Loan;
  credits: number;
  state: DealsState;
  then: (action: Promise<void>) => void;
}

function LoanCard({ loan, credits, state, then }: LoanProps) {
  const most = Math.min(loan.owed, credits);
  const [typed, setTyped] = useState<string | null>(null);
  const value = typed ?? String(most);
  const amount = parse(value, 1, most);
  const { isBusy } = state;
  const due = loan.late ? `${days(-loan.daysLeft)} late` : loan.daysLeft === 0 ? 'Due today' : `${days(loan.daysLeft)} left`;

  return (
    <article class={`${styles.loan} ${loan.late ? styles.loanLate : ''}`}>
      <div class={styles.loanHead}>
        <h2 class={styles.shopName}>You owe {loan.name} {yen(loan.owed)}</h2>
        <Badge size="xs" variant={loan.late ? 'danger' : loan.daysLeft <= 1 ? 'warning' : 'default'}>{due}</Badge>
      </div>
      <p class={styles.muted}>
        {[`Borrowed ${yen(loan.borrowed)}`, loan.fee > 0 && `fee ${yen(loan.fee)}`, loan.lateCharge > 0 && `late charges ${yen(loan.lateCharge)}`,
          loan.paid > 0 && `paid ${yen(loan.paid)}`].filter(Boolean).join(' · ')}
      </p>
      <p class={`${styles.muted} ${loan.late ? styles.bad : ''}`}>
        {loan.late
          ? `They take ${percent(loan.cut)} of every delivery until this is paid, and it grows by ${yen(loan.lateFee)} a day.`
          : `Due ${loan.dueOn} (UTC). After that it grows by ${yen(loan.lateFee)} a day and they take ${percent(loan.cut)} of every delivery.`}
      </p>
      <div class={styles.loanActions}>
        {credits > 0 && loan.owed > 0 && (
          <Amount id={`pay-${loan.id}`} label={`How much to pay ${loan.name}`} value={value} min={1} max={most} onInput={setTyped} />
        )}
        <Button size="sm" disabled={isBusy || amount === null} onClick={() => then(state.pay(loan.id, amount!).then(() => setTyped(null)))}>
          {credits < 1 ? 'You have nothing to pay with' : amount === null ? `Between ¥1 and ${yen(most)}` : amount === loan.owed ? 'Pay it off' : `Pay ${yen(amount)}`}
        </Button>
        {loan.askChance !== null && (
          <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => then(state.ask(loan.id))}>
            Ask for 3 more days ({loan.askChance}%)
          </Button>
        )}
        {loan.collectors && (
          <Button size="sm" variant="danger" disabled={isBusy} onClick={() => state.face(loan.id)}>
            Face the {loan.collectors}
          </Button>
        )}
      </div>
      {loan.collectors && <p class={styles.muted}>Beat them once and the late charges are gone, with two days to pay the rest.</p>}
    </article>
  );
}

function LenderCard({ lender, busy, onBorrow }: { lender: Lender; busy: boolean; onBorrow: (amount: number) => void }) {
  const [value, setValue] = useState(String(Math.min(lender.limit, Math.max(lender.min, 100))));
  const amount = parse(value, lender.min, lender.limit);
  return (
    <article class={`${styles.loan} ${lender.problem ? styles.loanLocked : ''}`}>
      <h2 class={styles.shopName}>{lender.name}</h2>
      <p class={styles.muted}>{lender.about}</p>
      <dl class={styles.terms}>
        <dt>Up to</dt><dd>{yen(lender.limit)}</dd>
        <dt>Fee</dt><dd>{lender.fee > 0 ? percent(lender.fee) : 'none'}</dd>
        <dt>Time</dt><dd>{days(lender.days)}</dd>
        <dt>Late</dt>
        <dd>
          +{percent(lender.lateFee)} a day, {percent(lender.cut)} of your pay{lender.collectors && ', and a visit'}
        </dd>
      </dl>
      {lender.problem ? (
        <p class={styles.muted}>{lender.problem}</p>
      ) : (
        <>
          <div class={styles.loanActions}>
            <Amount
              id={`borrow-${lender.code}`} label={`How much to borrow from ${lender.name}`} value={value}
              min={lender.min} max={lender.limit} onInput={setValue}
            />
            <Button size="sm" disabled={busy || amount === null} aria-label={`Borrow from ${lender.name}`} onClick={() => onBorrow(amount!)}>
              Borrow
            </Button>
          </div>
          <p class={styles.muted}>
            {amount === null
              ? `Between ${yen(lender.min)} and ${yen(lender.limit)}.`
              : `You pay back ${yen(amount + Math.ceil(amount * lender.fee))}.`}
          </p>
        </>
      )}
    </article>
  );
}
