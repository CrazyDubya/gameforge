/**
 * Drones Page - Who follows you, who is out on an errand, and what is for sale
 */

import { useState } from 'preact/hooks';
import { Link } from 'wouter-preact';
import { Badge, Button, Card, Progress, Skeleton } from '@components/ui';
import { useDrones, useNow, type DronesState } from '@/hooks';
import type { Drone, DroneModel, Errand, Hangar } from '@/api/droneService';
import { formatDuration } from '@/utils/time';
import styles from '../cards.module.css';

const yen = (n: number) => `¥${n.toLocaleString()}`;

export function Drones() {
  const state = useDrones();
  const { hangar, error, load } = state;

  if (!hangar) {
    if (!error) return <Skeleton variant="card" height="400px" />;
    return (
      <Card variant="outlined" padding="lg">
        <p class={styles.bad}>{error}</p>
        <Button onClick={load}>Try again</Button>
      </Card>
    );
  }

  const { drones, slots, errands, models, onTheJob, weather } = hangar;
  return (
    <div class={styles.page}>
      <Link href="/inventory" class={styles.back}>← Inventory</Link>
      <header class={styles.header}>
        <h1 class={styles.title}>Drones</h1>
        <p class={styles.muted}>
          One drone can follow you and help on the job. The others can run errands and earn while you ride.
          You have {drones.length} of {slots}.
        </p>
        {onTheJob && <p class={styles.muted}>You are on a job, so the drone that follows you stays as it is until you finish.</p>}
      </header>
      {drones.length > 0 && (
        <section>
          <h2 class={styles.section}>Yours</h2>
          <ul class={styles.grid}>
            {drones.map((d) => <li key={d.id}><DroneCard drone={d} hangar={hangar} state={state} /></li>)}
          </ul>
        </section>
      )}
      {drones.length > 0 && (
        <section>
          <h2 class={styles.section}>Errands</h2>
          {weather.risk > 0 && (
            <p class={styles.weather}>{weather.name}: every errand is {weather.risk}% riskier to start now.</p>
          )}
          <ul class={styles.grid}>
            {errands.map((e) => <li key={e.code}><ErrandCard errand={e} hangar={hangar} state={state} /></li>)}
          </ul>
        </section>
      )}
      <section>
        <h2 class={styles.section}>For sale</h2>
        <ul class={styles.grid}>
          {models.map((m) => <li key={m.code}><ModelCard model={m} state={state} /></li>)}
        </ul>
      </section>
    </div>
  );
}

function DroneCard({ drone: d, hangar, state }: { drone: Drone; hangar: Hangar; state: DronesState }) {
  const now = useNow(30_000);
  const [isSelling, setSelling] = useState(false);
  const [newName, setNewName] = useState<string | null>(null);
  const { isBusy, act } = state;
  const status = d.errand
    ? d.errand.back ? 'Back' : `${formatDuration(Date.parse(d.errand.backAt) - now)} left`
    : d.following ? 'With you' : 'At home';

  const saveName = async (e: Event) => {
    e.preventDefault();
    await state.rename(d.id, newName!.trim());
    setNewName(null);
  };

  return (
    <article class={`${styles.card} ${d.following || d.errand?.back ? styles.active : ''}`}>
      <div class={styles.cardHead}>
        <h3 class={styles.name}>{d.name}</h3>
        <Badge size="xs" variant={d.errand?.back ? 'success' : d.errand ? 'warning' : d.following ? 'algorithm' : 'default'}>{status}</Badge>
      </div>
      {newName !== null ? (
        <form class={styles.actions} onSubmit={saveName}>
          <input
            class={styles.input} aria-label={`New name for ${d.name}`} maxLength={24} value={newName}
            onInput={(e) => setNewName(e.currentTarget.value)}
          />
          <Button size="sm" type="submit" disabled={isBusy || !newName.trim()}>Save</Button>
          <Button size="sm" variant="ghost" onClick={() => setNewName(null)}>Cancel</Button>
        </form>
      ) : (
        d.name !== d.modelName && <p class={styles.muted}>{d.modelName}</p>
      )}
      <p class={styles.terms}>{d.errand ? d.errand.name : d.help}</p>
      <div class={styles.progress}>
        <Progress value={d.condition} max={100} size="sm" class={styles.bar} aria-label="Condition" />
        <span>{d.condition}%</span>
      </div>
      {d.condition === 0 ? (
        <p class={styles.bad}>A wreck. It cannot help or fly until it is repaired.</p>
      ) : (
        !d.canFly && <p class={styles.bad}>Too damaged to fly alone.</p>
      )}
      <div class={styles.actions}>
        {d.errand ? (
          d.errand.back ? (
            <Button size="sm" disabled={isBusy} aria-label={`Collect from ${d.name}`} onClick={() => act(d.id, 'collect')}>Collect</Button>
          ) : (
            <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => act(d.id, 'recall')}>Call back without pay</Button>
          )
        ) : isSelling ? (
          <>
            <Button size="sm" variant="danger" disabled={isBusy} onClick={() => act(d.id, 'sell')}>Sell for {yen(d.salePrice)}</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelling(false)}>Keep it</Button>
          </>
        ) : (
          <>
            {d.following ? (
              <Button size="sm" variant="secondary" disabled={isBusy || hangar.onTheJob} onClick={() => act(d.id, 'stay')}>Leave at home</Button>
            ) : (
              <Button
                size="sm" disabled={isBusy || hangar.onTheJob || d.condition === 0} aria-label={`Take ${d.name} along`}
                onClick={() => act(d.id, 'follow')}
              >
                Take along
              </Button>
            )}
            {d.condition < 100 && (
              <Button size="sm" variant="secondary" disabled={isBusy || hangar.credits < d.repairPrice} onClick={() => act(d.id, 'repair')}>
                Repair {yen(d.repairPrice)}
              </Button>
            )}
            {newName === null && <Button size="sm" variant="ghost" onClick={() => setNewName(d.name)}>Rename</Button>}
            <Button size="sm" variant="ghost" disabled={d.following && hangar.onTheJob} onClick={() => setSelling(true)}>Sell</Button>
          </>
        )}
      </div>
    </article>
  );
}

function ErrandCard({ errand: e, hangar, state }: { errand: Errand; hangar: Hangar; state: DronesState }) {
  const fits = hangar.drones.filter((d) => e.models.includes(d.model));
  const ready = fits.filter((d) => !d.errand && d.canFly && !(d.following && hangar.onTheJob));
  const modelNames = hangar.models.filter((m) => e.models.includes(m.code)).map((m) => m.name);
  const problem = e.gone
    ? 'Taken for today. Back tomorrow (UTC).'
    : fits.length === 0
      ? `Needs a ${modelNames.join(' or a ')}`
      : ready.length === 0 ? 'No drone is free for it' : null;
  return (
    <article class={`${styles.card} ${problem ? styles.locked : ''}`}>
      <div class={styles.cardHead}>
        <h3 class={styles.name}>{e.name}</h3>
        <Badge size="xs">{e.hours}h</Badge>
      </div>
      <p class={styles.muted}>{e.about}</p>
      <dl class={styles.facts}>
        <dt>Pays</dt>
        <dd class={styles.good}>{yen(e.credits)}{e.xp > 0 && ` · ${e.xp} XP`}</dd>
        {e.standing.map(({ faction, change }) => (
          <>
            <dt>Standing</dt>
            <dd class={change > 0 ? styles.good : styles.bad}>{change > 0 ? '+' : '−'}{Math.abs(change)} {faction.name}</dd>
          </>
        ))}
        <dt>Risk</dt>
        <dd>{e.risk}% chance of damage and half pay</dd>
      </dl>
      <div class={styles.actions}>
        {problem
          ? <span class={styles.muted}>{problem}</span>
          : ready.map((d) => (
              <Button
                key={d.id} size="sm" disabled={state.isBusy} aria-label={`Send ${d.name} to ${e.name}`}
                onClick={() => state.send(d.id, e.code)}
              >
                Send {d.name}
              </Button>
            ))}
      </div>
    </article>
  );
}

function ModelCard({ model: m, state }: { model: DroneModel; state: DronesState }) {
  return (
    <article class={`${styles.card} ${m.problem ? styles.locked : ''}`}>
      <h3 class={styles.name}>{m.name}</h3>
      <p class={styles.muted}>{m.about}</p>
      <p class={styles.terms}>{m.help}</p>
      <div class={styles.actions}>
        <Button size="sm" disabled={state.isBusy || !!m.problem} aria-label={`Buy ${m.name}`} onClick={() => state.buy(m.code)}>
          Buy {yen(m.price)}
        </Button>
        {m.problem && <span class={styles.muted}>{m.problem}</span>}
      </div>
    </article>
  );
}
