/**
 * War Theater - the faction wars and the operations a player can run in them
 */

import { Link } from 'wouter-preact';
import { Badge, Button, Card, Skeleton } from '@components/ui';
import { useNow, useWarTheater } from '@/hooks';
import {
  lastOperation,
  selectedObjective,
  selectedWar,
  selectObjective,
  selectWar,
  theater,
  theaterError,
} from '@/stores/warTheaterStore';
import type {
  OperationResult,
  Theater,
  TheaterWar,
  WarEvent,
  WarObjective,
  WarOperation,
  WarSide,
} from '@/api/factionService';
import { formatAgo, formatClock, formatDuration } from '@/utils/time';
import styles from './War.module.css';

const EVENT_TEXT: Record<WarEvent['type'], string> = {
  SUPPLY: 'funded supplies',
  INTEL: 'scouted',
  BLOCKADE: 'ran the blockade',
  SABOTAGE: 'cut the network',
  MISSION: 'finished a delivery',
};

export function War() {
  const { isConnected, isBusy, refresh, runOperation } = useWarTheater();
  const now = useNow(1000);
  const data = theater.value;
  const war = selectedWar.value;

  return (
    <div class={styles.page}>
      <header class={styles.header}>
        <div>
          <h1 class={styles.title}>War Theater</h1>
          <p class={styles.subtitle}>Pick a side, take districts, and get paid if your side wins.</p>
        </div>
        <Badge variant={isConnected ? 'success' : 'default'} size="sm">
          {isConnected ? 'Live' : 'Refreshes every 30s'}
        </Badge>
      </header>

      {!data || !war ? (
        theaterError.value ? (
          <Card variant="outlined" padding="lg">
            <p class={styles.error}>{theaterError.value}</p>
            <Button variant="secondary" size="sm" onClick={refresh}>Try again</Button>
          </Card>
        ) : data ? (
          <Card variant="outlined" padding="lg">
            <p class={styles.muted}>No wars right now. The streets are quiet.</p>
          </Card>
        ) : (
          <Skeleton variant="card" height="400px" />
        )
      ) : (
        <div class={styles.content}>
          <div class={styles.main}>
            {data.wars.length > 1 && (
              <div class={styles.tabs} role="group" aria-label="Wars">
                {data.wars.map((w) => (
                  <button
                    key={w.id}
                    class={`${styles.tab} ${w.id === war.id ? styles.selected : ''}`}
                    aria-pressed={w.id === war.id}
                    onClick={() => selectWar(w.id)}
                  >
                    <span class={styles.tabName}>{w.name}</span>
                    <span class={styles.muted}>
                      {w.attacker.score} : {w.defender.score}
                      {w.mySide && ' · you have a side'}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <WarPanel war={war} now={now} />
            <Operations
              war={war}
              data={data}
              target={selectedObjective.value}
              now={now}
              busy={isBusy}
              onRun={(type) => runOperation(war.id, type, selectedObjective.value?.id)}
            />
          </div>

          <aside class={styles.sidebar}>
            <Feed events={data.events} now={now} />
            <Districts districts={data.districts} />
            {data.pastWars.length > 0 && <PastWars wars={data.pastWars} />}
          </aside>
        </div>
      )}
    </div>
  );
}

const swatch = (color: string | null) => ({ '--side': color ?? 'var(--text-secondary)' });

function FactionName({ faction }: { faction: { id: string; name: string; color: string | null } }) {
  return (
    <Link href={`/factions/${faction.id}`} class={styles.faction} style={swatch(faction.color)}>
      {faction.name}
    </Link>
  );
}

function WarPanel({ war, now }: { war: TheaterWar; now: number }) {
  const mine = [war.attacker, war.defender].find((side) => side.id === war.mySide);

  return (
    <Card variant="outlined" padding="md">
      <div class={styles.warHeader}>
        <h2 class={styles.warName}>{war.name}</h2>
        {war.endsAt && (
          <span class={styles.muted}>Ends in {formatDuration(Date.parse(war.endsAt) - now)}</span>
        )}
      </div>
      {war.briefing && <p class={styles.briefing}>{war.briefing}</p>}

      <div class={styles.sides}>
        <SideScore side={war.attacker} war={war} />
        <SideScore side={war.defender} war={war} />
      </div>
      <p class={styles.muted}>First to {war.victoryScore} points wins. If time runs out, the higher score does.</p>

      {war.objectives.length > 0 && (
        <>
          <h3 class={styles.sectionTitle}>Districts</h3>
          <div class={styles.objectives}>
            {war.objectives.map((objective) => (
              <Objective key={objective.id} objective={objective} war={war} />
            ))}
          </div>
        </>
      )}

      {(mine || war.topContributors.length > 0) && (
        <div class={styles.people}>
          {mine && (
            <p>
              You fight for <strong>{mine.name}</strong>
              {war.myPoints > 0
                ? ` and have earned ${war.myPoints} points${war.myRank ? `, rank ${war.myRank} on your side` : ''}.`
                : '. You have not scored in this war yet.'}
            </p>
          )}
          {war.topContributors.length > 0 && (
            <ol class={styles.contributors} aria-label="Top contributors">
              {war.topContributors.map((c) => {
                const side = c.factionId === war.attacker.id ? war.attacker : war.defender;
                return (
                  <li key={`${c.handle}-${c.factionId}`} class={styles.faction} style={swatch(side.color)}>
                    @{c.handle} <span class={styles.muted}>{c.points}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </Card>
  );
}

function SideScore({ side, war }: { side: WarSide; war: TheaterWar }) {
  return (
    <div class={styles.side} style={swatch(side.color)}>
      <div class={styles.sideHead}>
        <FactionName faction={side} />
        <span class={styles.score}>{side.score}</span>
      </div>
      <div
        class={styles.bar}
        role="progressbar"
        aria-label={`${side.name} score`}
        aria-valuenow={Math.min(side.score, war.victoryScore)}
        aria-valuemin={0}
        aria-valuemax={war.victoryScore}
      >
        <div class={styles.fill} style={{ width: `${Math.min(100, (side.score / war.victoryScore) * 100)}%` }} />
      </div>
      <span class={styles.muted}>Their own forces add {side.forcesPerHour} an hour</span>
    </div>
  );
}

function Objective({ objective, war }: { objective: WarObjective; war: TheaterWar }) {
  const captor = [war.attacker, war.defender].find((side) => side.id === objective.capturedBy);
  const isSelected = selectedObjective.value?.id === objective.id;

  return (
    <button
      class={`${styles.objective} ${isSelected ? styles.selected : ''}`}
      disabled={!!captor}
      aria-pressed={isSelected}
      onClick={() => selectObjective(objective.id)}
    >
      <span class={styles.objectiveHead}>
        <strong>{objective.name}</strong>
        {isSelected && <span class={styles.target}>Target</span>}
      </span>
      {objective.description && <span class={styles.muted}>{objective.description}</span>}
      {captor ? (
        <span class={styles.faction} style={swatch(captor.color)}>Taken by {captor.name}</span>
      ) : (
        <>
          {[
            { side: war.attacker, points: objective.attackerPoints },
            { side: war.defender, points: objective.defenderPoints },
          ].map(({ side, points }) => (
            <span key={side.id} class={styles.progress} style={swatch(side.color)}>
              <span class={styles.bar} title={side.name}>
                <span class={styles.fill} style={{ width: `${(points / objective.targetPoints) * 100}%` }} />
              </span>
              <span class={styles.progressValue}>{points}</span>
            </span>
          ))}
          <span class={styles.muted}>
            First to {objective.targetPoints} takes it (+{objective.bonusPoints})
          </span>
        </>
      )}
    </button>
  );
}

function describeResult(result: OperationResult): string {
  const roll = result.roll ? ` Rolled ${result.roll.total}, needed ${result.roll.difficulty}.` : '';
  if (!result.success) return `It went wrong. No points this time.${roll}`;
  const where = result.district ? ` in ${result.district}` : '';
  const captured = result.captured ? ` ${result.district} now belongs to ${result.factionName}.` : '';
  return `${result.points} points for ${result.factionName}${where}.${captured}${roll}`;
}

function Operations({
  war,
  data,
  target,
  now,
  busy,
  onRun,
}: {
  war: TheaterWar;
  data: Theater;
  target: WarObjective | null;
  now: number;
  busy: boolean;
  onRun: (type: WarOperation['type']) => void;
}) {
  const result = lastOperation.value;
  const { creditsPerPoint, victoryReputation, cooldownMinutes } = data.rules;
  // Never more than the whole cooldown, even if this device's clock is off
  const wait = data.cooldownEndsAt
    ? Math.min(Date.parse(data.cooldownEndsAt) - now, cooldownMinutes * 60_000)
    : 0;

  return (
    <Card variant="outlined" padding="md">
      <div class={styles.warHeader}>
        <h2 class={styles.sectionTitle}>Operations{war.mySide && target && `: ${target.name}`}</h2>
        {war.mySide && wait > 0 && <Badge variant="warning" size="sm">Ready in {formatClock(wait)}</Badge>}
      </div>

      {result && (
        <p class={result.success ? styles.success : styles.failure} role="status">
          {describeResult(result)}
        </p>
      )}

      {war.cannotFightReason ? (
        <div class={styles.noSide}>
          <p>{war.cannotFightReason}</p>
          <p class={styles.muted}>
            See the jobs from <Link href={`/factions/${war.attacker.id}`}>{war.attacker.name}</Link> or{' '}
            <Link href={`/factions/${war.defender.id}`}>{war.defender.name}</Link>. Each delivery for them also
            scores in this war.
          </p>
        </div>
      ) : (
        <>
          <div class={styles.operations}>
            {data.operations.map((op) => {
              const broke = op.cost > data.credits;
              return (
                <div key={op.type} class={styles.operation}>
                  <h3>{op.name}</h3>
                  <p class={styles.muted}>{op.description}</p>
                  <p class={styles.odds}>
                    <strong>+{op.points}</strong>{' '}
                    {op.cost > 0 ? `for ¥${op.cost}` : `${op.successChance}% chance (${op.skill})`}
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy || wait > 0 || broke}
                    onClick={() => onRun(op.type)}
                  >
                    {broke ? 'Not enough money' : 'Go'}
                  </Button>
                </div>
              );
            })}
          </div>
          <p class={styles.muted}>
            One operation every {cooldownMinutes} minutes. If your side wins, you get ¥{creditsPerPoint} per point
            and {victoryReputation} standing. The other side likes you a little less each time.
          </p>
        </>
      )}
    </Card>
  );
}

function Feed({ events, now }: { events: WarEvent[]; now: number }) {
  return (
    <Card variant="outlined" padding="md">
      <h2 class={styles.sectionTitle}>Latest</h2>
      {events.length === 0 ? (
        <p class={styles.muted}>Nobody has moved yet.</p>
      ) : (
        <ul class={styles.feed}>
          {events.map((e) => (
            <li key={e.id} style={swatch(e.factionColor)}>
              <span>
                @{e.handle} {EVENT_TEXT[e.type]}
                {e.district && ` in ${e.district}`}
                {e.captured && ' and took the district'}
              </span>
              <span class={styles.muted}>
                +{e.points} {e.factionName} · {formatAgo(e.at, now)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Districts({ districts }: { districts: Theater['districts'] }) {
  return (
    <Card variant="outlined" padding="md">
      <h2 class={styles.sectionTitle}>Who holds the city</h2>
      <ul class={styles.districts}>
        {districts.map((d) => (
          <li key={d.id} title={d.description ?? undefined}>
            <span>
              {d.name}
              {d.isContested && <Badge variant="danger" size="xs">Contested</Badge>}
            </span>
            {d.controlledBy ? <FactionName faction={d.controlledBy} /> : <span class={styles.muted}>Nobody</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PastWars({ wars }: { wars: Theater['pastWars'] }) {
  return (
    <Card variant="outlined" padding="md">
      <h2 class={styles.sectionTitle}>Past wars</h2>
      <ul class={styles.feed}>
        {wars.map((w) => {
          const winner = [w.attacker, w.defender].find((side) => side.id === w.winnerId);
          return (
            <li key={w.id} style={swatch(winner?.color ?? null)}>
              <span>
                {w.name}: {winner ? `${winner.name} won` : 'a draw'}, {w.attacker.score} to {w.defender.score}
              </span>
              {w.myPayout > 0 && <span class={styles.success}>You were paid ¥{w.myPayout}</span>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export default War;
