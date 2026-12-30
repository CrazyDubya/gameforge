/**
 * The mission in progress, wired to the stores. After a delivery it shows the
 * payout, and otherwise says there is no mission.
 */

import { Link } from 'wouter-preact';
import { Badge, Button, Card } from '@components/ui';
import { useMissionData } from '@/hooks';
import { activeMission, lastPayout, lastStepResult } from '@/stores/missionStore';
import { wingman } from '@/stores/droneStore';
import { toActiveMission } from '@/utils/missions';
import { ActiveMissionTracker } from '../ActiveMissionTracker';
import styles from './CurrentMission.module.css';

export function CurrentMission() {
  const { isBusy, attemptStep, completeMission, abandonMission, loadActive } = useMissionData();
  const active = activeMission.value;
  const payout = lastPayout.value;

  if (active) {
    return (
      <ActiveMissionTracker
        mission={toActiveMission(active)}
        steps={active.checkpoints}
        cargoCondition={active.cargoCondition}
        lastResult={lastStepResult.value}
        weather={active.weather}
        helper={wingman.value}
        busy={isBusy}
        onStep={attemptStep}
        onComplete={completeMission}
        onAbandon={abandonMission}
        onExpire={loadActive}
      />
    );
  }

  if (payout) {
    return (
      <Card variant="terminal" padding="md">
        <div class={styles.panel} role="status">
          <div class={styles.badges}>
            <Badge variant="success" size="sm">Delivered</Badge>
            {payout.perfect && <Badge variant="algorithm" size="sm">Perfect condition</Badge>}
            {payout.timeBonus && <Badge variant="default" size="sm">Early bonus</Badge>}
            {(payout.repeatPay ?? 1) < 1 && (
              <Badge variant="warning" size="sm">Done before today: {Math.round(payout.repeatPay! * 100)}% pay</Badge>
            )}
          </div>
          <h3 class={styles.title}>{payout.title}</h3>
          <dl class={styles.figures}>
            <div>
              <dt>Paid</dt>
              <dd>¥{payout.credits.toLocaleString()}</dd>
            </div>
            <div>
              <dt>XP</dt>
              <dd>+{payout.xp}</dd>
            </div>
            <div>
              <dt>Rating</dt>
              <dd>+{payout.ratingChange.toFixed(2)}</dd>
            </div>
          </dl>
          {!payout.perfect && (
            <p class={styles.text}>The cargo arrived at {payout.cargoCondition}% condition.</p>
          )}
          {payout.reputation.length > 0 && (
            <ul class={styles.standing}>
              {payout.reputation.map((r) => (
                <li key={r.factionId}>
                  <Link href={`/factions/${r.factionId}`}>{r.name}</Link>{' '}
                  <span class={r.change > 0 ? styles.up : styles.down}>
                    {r.change > 0 ? '+' : ''}
                    {r.change}
                  </span>{' '}
                  standing, now {r.value}
                </li>
              ))}
            </ul>
          )}
          {payout.weather && (
            <p class={styles.text}>Includes {Math.round(payout.weather.bonus * 100)}% for riding in the {payout.weather.name.toLowerCase()}.</p>
          )}
          {payout.extra && <p class={styles.up}>The client added a {payout.extra}.</p>}
          {payout.war && (
            <p class={styles.text}>
              {payout.war.captured
                ? `Your delivery won ${payout.war.district} in `
                : `This added ${payout.war.points} points to `}
              <Link href="/war">{payout.war.warName}</Link>.
            </p>
          )}
          {payout.deals.map((deal) => (
            <p key={deal.text} class={deal.good ? styles.up : styles.down}>{deal.text}</p>
          ))}
          {payout.tierUp && (
            <p class={styles.tierUp}>
              You reached Tier {payout.newTier}. New missions are open, and you have <Link href="/character">points to spend</Link>.
            </p>
          )}
          <Button variant="secondary" size="sm" onClick={() => (lastPayout.value = null)}>
            Continue
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card variant="outlined" padding="md">
      <div class={styles.panel}>
        <h3 class={styles.title}>No Active Mission</h3>
        <p class={styles.text}>Accept a mission to get started.</p>
      </div>
    </Card>
  );
}
