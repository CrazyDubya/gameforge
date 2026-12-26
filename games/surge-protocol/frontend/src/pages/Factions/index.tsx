/**
 * Factions Page - every faction, and one in detail at /factions/:id
 */

import { useCallback, useEffect, useState } from 'preact/hooks';
import { Link, useParams } from 'wouter-preact';
import { Badge, Button, Card, Skeleton } from '@components/ui';
import {
  factionService,
  type FactionDetail,
  type FactionLink,
  type FactionMember,
  type FactionSummary,
  type ReputationTier,
  type StandingResponse,
} from '@/api/factionService';
import { useCharacterData } from '@/hooks';
import { toast } from '@/stores/uiStore';
import { factions as standings, type FactionStanding } from '@/stores/characterStore';
import styles from './Factions.module.css';

const TIERS: Array<{ tier: ReputationTier; description: string }> = [
  { tier: 'REVERED', description: '90 and up: 20% extra pay' },
  { tier: 'ALLIED', description: '60 and up: 10% extra pay' },
  { tier: 'FRIENDLY', description: '20 and up: join, trusted jobs, 5% extra pay' },
  { tier: 'NEUTRAL', description: 'Open jobs only' },
  { tier: 'UNFRIENDLY', description: '-20 and below' },
  { tier: 'HOSTILE', description: '-60 and below' },
];

export function Factions() {
  const { id } = useParams<{ id?: string }>();
  const { loadFactions } = useCharacterData();
  const [factions, setFactions] = useState<FactionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setFactions((await factionService.list()).factions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load factions');
    }
  }, []);

  useEffect(() => {
    load();
    loadFactions();
  }, [load, loadFactions]);

  return (
    <div class={styles.factions}>
      <div class={styles.main}>
        {id ? (
          <FactionPage key={id} id={id} onChange={loadFactions} />
        ) : (
          <>
            <header class={styles.header}>
              <h1 class={styles.title}>Factions</h1>
              <p class={styles.subtitle}>
                Do a faction's jobs to earn its trust. Trust brings better pay, and a side to fight on.
              </p>
            </header>
            {error ? (
              <Card variant="outlined" padding="lg">
                <p class={styles.errorText}>{error}</p>
                <Button variant="secondary" onClick={load}>Try again</Button>
              </Card>
            ) : !factions ? (
              <Skeleton variant="card" height="400px" />
            ) : (
              <div class={styles.factionGrid}>
                {factions.map((faction) => (
                  <FactionCard
                    key={faction.id}
                    faction={faction}
                    standing={standings.value.find((s) => s.factionId === faction.id)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <aside class={styles.sidebar}>
        <Card variant="outlined" padding="md">
          <h3 class={styles.sidebarTitle}>Your Standings</h3>
          <div class={styles.standingsList}>
            {standings.value.length > 0 ? (
              standings.value.map((s) => (
                <Link key={s.factionId} href={`/factions/${s.factionId}`} class={styles.standingItem}>
                  <span class={styles.standingName}>{s.name}</span>
                  <span class={styles.standingInfo}>
                    <TierName tier={s.tier} /> {s.reputation}
                    {s.isMember && <Badge variant="success" size="xs">Member</Badge>}
                  </span>
                </Link>
              ))
            ) : (
              <p class={styles.emptyText}>Nobody knows you yet. Finish a job to change that.</p>
            )}
          </div>
        </Card>

        <Card variant="outlined" padding="md">
          <h3 class={styles.sidebarTitle}>What Standing Means</h3>
          <div class={styles.tierLegend}>
            {TIERS.map(({ tier, description }) => (
              <div key={tier} class={styles.legendItem}>
                <TierName tier={tier} />
                <span class={styles.legendDesc}>{description}</span>
              </div>
            ))}
          </div>
        </Card>
      </aside>
    </div>
  );
}

// =============================================================================
// List
// =============================================================================

function TierName({ tier }: { tier: string }) {
  return <span class={`${styles.standingTier} ${styles[tier.toLowerCase()] ?? ''}`}>{tier}</span>;
}

function FactionIcon({ faction, large }: { faction: { factionType: string; color: string | null }; large?: boolean }) {
  return (
    <div
      class={large ? styles.detailIcon : styles.factionIcon}
      style={{ borderColor: faction.color ?? undefined }}
      aria-hidden="true"
    >
      {ICONS[faction.factionType] ?? '◈'}
    </div>
  );
}

/** Reputation runs from -100 to 100; the middle of the bar is 0. */
function StandingBar({ value, tier }: { value: number; tier: string }) {
  return (
    <div class={styles.standingBar}>
      <div
        class={`${styles.standingFill} ${styles[tier.toLowerCase()] ?? ''}`}
        style={{ width: `${(value + 100) / 2}%` }}
      />
    </div>
  );
}

function FactionCard({ faction, standing }: { faction: FactionSummary; standing?: FactionStanding }) {
  return (
    <Link href={`/factions/${faction.id}`} class={styles.factionCard}>
      <div class={styles.cardHeader}>
        <FactionIcon faction={faction} />
        <div class={styles.factionInfo}>
          <h2 class={styles.factionName}>{faction.name}</h2>
          <span class={styles.factionType}>{faction.factionType.replace('_', ' ')}</span>
        </div>
        {standing?.isMember && <Badge variant="success" size="sm">Member</Badge>}
      </div>

      {faction.tagline && <p class={styles.tagline}>"{faction.tagline}"</p>}

      {standing && (
        <div class={styles.cardStanding}>
          <StandingBar value={standing.reputation} tier={standing.tier} />
          <div class={styles.standingMeta}>
            <TierName tier={standing.tier} />
            <span class={styles.repValue}>{standing.reputation}</span>
          </div>
        </div>
      )}

      <div class={styles.cardFooter}>
        <span>{faction.districts} {faction.districts === 1 ? 'district' : 'districts'}</span>
        {faction.isJoinable && <span>Takes members</span>}
        {faction.activeWars > 0 && <Badge variant="danger" size="xs">At war</Badge>}
      </div>
    </Link>
  );
}

// =============================================================================
// One faction
// =============================================================================

interface FactionData extends FactionDetail {
  standing: StandingResponse;
  members: FactionMember[];
}

function FactionPage({ id, onChange }: { id: string; onChange: () => Promise<void> }) {
  const [data, setData] = useState<FactionData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [detail, standing, { members }] = await Promise.all([
        factionService.get(id),
        factionService.getStanding(id),
        factionService.getMembers(id),
      ]);
      setData({ ...detail, standing, members });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load this faction');
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (action: () => Promise<{ message: string }>) => {
    setIsBusy(true);
    try {
      toast.success((await action()).message);
      setConfirmLeave(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That did not work');
    }
    await Promise.all([load(), onChange()]);
    setIsBusy(false);
  };

  const back = (
    <Link href="/factions" class={styles.backButton}>
      <span class={styles.backIcon} aria-hidden="true">←</span>
      All factions
    </Link>
  );

  if (error || !data) {
    return (
      <>
        {back}
        {error ? (
          <Card variant="outlined" padding="lg">
            <p class={styles.errorText}>{error}</p>
            <Button variant="secondary" onClick={load}>Try again</Button>
          </Card>
        ) : (
          <Skeleton variant="card" height="400px" />
        )}
      </>
    );
  }

  const { faction, standing: response } = data;
  const { standing, nextTier } = response;

  return (
    <>
      {back}
      <div class={styles.detailView}>
        <div class={styles.detailHeader}>
          <FactionIcon faction={faction} large />
          <div class={styles.detailInfo}>
            <h1 class={styles.detailName}>{faction.name}</h1>
            <span class={styles.detailType}>{faction.factionType.replace('_', ' ')}</span>
            <p class={styles.description}>{faction.description}</p>
          </div>
        </div>

        <Card variant="outlined" padding="md">
          <h2 class={styles.sectionTitle}>Your Standing</h2>
          <div class={styles.standingDetail}>
            <StandingBar value={standing.reputationValue} tier={standing.reputationTier} />
            <div class={styles.standingLabels}>
              <span>
                <TierName tier={standing.reputationTier} /> {standing.reputationValue}
                {standing.rank && `, ${standing.rank.toLowerCase()}`}
              </span>
              {nextTier && (
                <span class={styles.repValue}>
                  {nextTier.requiredReputation - standing.reputationValue} more to {nextTier.tier}
                </span>
              )}
            </div>
            <ul class={styles.perks}>
              {response.perks.map((perk) => (
                <li key={perk.tier} class={perk.isUnlocked ? styles.unlocked : undefined}>
                  <span aria-hidden="true">{perk.isUnlocked ? '✓' : '○'}</span>
                  <span>
                    {perk.description}
                    <small>{perk.isUnlocked ? 'You have this' : `At ${perk.requiredReputation} standing`}</small>
                  </span>
                </li>
              ))}
            </ul>
            <div class={styles.detailActions}>
              {standing.isMember ? (
                confirmLeave ? (
                  <>
                    <span class={styles.repValue}>Leaving costs {response.leavePenalty} standing.</span>
                    <Button variant="danger" size="sm" disabled={isBusy} onClick={() => act(() => factionService.leave(id))}>
                      Leave anyway
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmLeave(false)}>Stay</Button>
                  </>
                ) : (
                  <>
                    <Badge variant="success" size="sm">Member</Badge>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmLeave(true)}>Leave</Button>
                  </>
                )
              ) : response.canJoin ? (
                <Button variant="primary" disabled={isBusy} onClick={() => act(() => factionService.join(id))}>
                  Join {faction.name}
                </Button>
              ) : (
                <span class={styles.repValue}>{response.joinProblem}</span>
              )}
            </div>
          </div>
        </Card>

        {data.activeWars.map((war) => (
          <Card key={war.id} variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>At War</h2>
            <div class={styles.jobRow}>
              <span>
                <strong>{war.name}</strong>
                <small>
                  {war.attacker.name} {war.attacker.score} to {war.defender.score} {war.defender.name}
                </small>
              </span>
              <Link href="/war" class={styles.textLink}>Go to the war</Link>
            </div>
          </Card>
        ))}

        <Card variant="outlined" padding="md">
          <h2 class={styles.sectionTitle}>Jobs</h2>
          {data.jobs.length === 0 ? (
            <p class={styles.description}>They have no work for couriers right now.</p>
          ) : (
            <>
              {data.jobs.map((job) => (
                <div key={job.id} class={styles.jobRow}>
                  <span>
                    <strong>{job.name}</strong>
                    <small>
                      Tier {job.tier}
                      {job.requiredReputation !== null && `, needs ${job.requiredReputation} standing`}
                    </small>
                  </span>
                  <span class={styles.repValue}>¥{job.pay} · +{job.reputationReward} standing</span>
                </div>
              ))}
              <Link href="/missions" class={styles.textLink}>Open the mission board</Link>
            </>
          )}
        </Card>

        <div class={styles.columns}>
          <Card variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>Friends and Enemies</h2>
            <Relations label="Allies" factions={data.allies} />
            <Relations label="Enemies" factions={data.enemies} />
          </Card>
          <Card variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>Districts</h2>
            {data.districts.length === 0 && <p class={styles.description}>They hold no ground.</p>}
            {data.districts.map((d) => (
              <div key={d.id} class={styles.jobRow}>
                <span>
                  <strong>{d.name}</strong>
                  <small>{d.description}</small>
                </span>
              </div>
            ))}
          </Card>
          <Card variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>Trusted Couriers</h2>
            {data.members.length === 0 && <p class={styles.description}>Nobody yet. It could be you.</p>}
            {data.members.map((m) => (
              <div key={m.handle} class={styles.jobRow}>
                <span>
                  <strong>@{m.handle}</strong>
                  <small>{m.rank ? m.rank.toLowerCase() : 'not a member'}</small>
                </span>
                <span class={styles.repValue}>{m.reputation}</span>
              </div>
            ))}
          </Card>
          <Card variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>Record</h2>
            <dl class={styles.stats}>
              <div><dt>Members</dt><dd>{data.stats.members}</dd></div>
              <div><dt>Wars won</dt><dd>{data.stats.warsWon}</dd></div>
              <div><dt>Wars lost</dt><dd>{data.stats.warsLost}</dd></div>
              <div><dt>Your deliveries</dt><dd>{standing.missionsCompleted}</dd></div>
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

function Relations({ label, factions }: { label: string; factions: FactionLink[] }) {
  return (
    <p class={styles.relations}>
      <span>{label}</span>
      {factions.length === 0
        ? 'None'
        : factions.map((f) => (
            <Link key={f.id} href={`/factions/${f.id}`} class={styles.textLink}>{f.name}</Link>
          ))}
    </p>
  );
}

const ICONS: Record<string, string> = {
  MEGACORP: '◈',
  CORPORATION: '◈',
  GANG: '⚔',
  SYNDICATE: '◆',
  GUILD: '⬡',
  LAW_ENFORCEMENT: '★',
  GOVERNMENT: '★',
  MOVEMENT: '◇',
  COLLECTIVE: '◉',
  CULT: '☆',
};

export default Factions;
