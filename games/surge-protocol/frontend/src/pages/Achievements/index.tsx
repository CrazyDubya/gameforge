/**
 * Achievements Page - What you reached, what is next, and how you compare
 */

import { Link, useRoute } from 'wouter-preact';
import { Badge, Button, Card, Progress, Skeleton } from '@components/ui';
import { useAchievements, useRankings } from '@/hooks';
import type { Achievement } from '@/api/achievementService';
import { CourierRecord } from './Record';
import styles from './Achievements.module.css';

const TABS = [
  { id: 'list', href: '/achievements', label: 'Achievements' },
  { id: 'rankings', href: '/achievements/rankings', label: 'Rankings' },
  { id: 'record', href: '/achievements/record', label: 'Your record' },
];

export function Achievements() {
  const [, params] = useRoute('/achievements/:tab?');
  const tab = TABS.find((t) => t.id === params?.tab)?.id ?? 'list';

  return (
    <div class={styles.page}>
      <header class={styles.header}>
        <h1 class={styles.title}>Achievements</h1>
        <p class={styles.muted}>The Algorithm keeps count. Claim a reward once you reach the goal.</p>
      </header>
      <nav class={styles.tabs} aria-label="Achievement sections">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            class={`${styles.tab} ${t.id === tab ? styles.selected : ''}`}
            aria-current={t.id === tab ? 'page' : undefined}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {tab === 'list' && <AchievementList />}
      {tab === 'rankings' && <Rankings />}
      {tab === 'record' && <CourierRecord />}
    </div>
  );
}

function Waiting({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error) return <Skeleton variant="card" height="400px" />;
  return (
    <Card variant="outlined" padding="lg">
      <p class={styles.muted}>{error}</p>
      <Button size="sm" onClick={onRetry}>Try again</Button>
    </Card>
  );
}

function AchievementList() {
  const { state, error, isBusy, load, claim, setTitle } = useAchievements();
  if (!state) return <Waiting error={error} onRetry={load} />;

  const categories = [...new Set(state.achievements.map((a) => a.category))];
  const ready = state.achievements.filter((a) => a.ready);
  const claimed = state.achievements.filter((a) => a.claimedAt).length;

  return (
    <>
      <div class={styles.summary}>
        <span>
          <strong>{state.points.earned}</strong> of {state.points.total} points
        </span>
        <span>
          <strong>{claimed}</strong> of {state.achievements.length} claimed
        </span>
        {ready.length > 0 && <strong class={styles.good}>{ready.length} ready to claim</strong>}
        {state.title && (
          <span class={styles.current}>
            Known as <strong>{state.title.text}</strong>
            <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => setTitle(null)}>Remove title</Button>
          </span>
        )}
      </div>
      {categories.map((category) => (
        <section key={category}>
          <h2 class={styles.category}>{category}</h2>
          <ul class={styles.grid}>
            {state.achievements
              .filter((a) => a.category === category)
              .map((a) => (
                <Entry
                  key={a.code}
                  achievement={a}
                  busy={isBusy}
                  isTitle={state.title?.code === a.code}
                  onClaim={() => claim(a)}
                  onTitle={() => setTitle(a)}
                />
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}

interface EntryProps {
  achievement: Achievement;
  busy: boolean;
  isTitle: boolean;
  onClaim: () => void;
  onTitle: () => void;
}

function Entry({ achievement: a, busy, isTitle, onClaim, onTitle }: EntryProps) {
  const rewards = [a.xp > 0 && `${a.xp} XP`, a.credits > 0 && `¥${a.credits.toLocaleString()}`, a.title && `title “${a.title}”`];
  return (
    <li class={`${styles.entry} ${a.ready ? styles.ready : ''} ${a.claimedAt ? styles.claimed : ''}`}>
      <div class={styles.entryHead}>
        <h3 class={styles.name}>{a.name}</h3>
        <Badge size="xs" variant={a.claimedAt ? 'success' : 'default'}>{a.points} pts</Badge>
      </div>
      <p class={styles.muted}>{a.description}</p>
      <p class={styles.reward}>{rewards.filter(Boolean).join(' · ')}</p>
      <div class={styles.foot}>
        {a.claimedAt ? (
          <>
            <span class={styles.good}>✓ Claimed</span>
            {a.title && (
              <Button size="sm" variant="secondary" disabled={busy || isTitle} aria-label={`Use the title ${a.title}`} onClick={onTitle}>
                {isTitle ? 'Your title' : 'Use title'}
              </Button>
            )}
          </>
        ) : a.ready ? (
          <Button size="sm" disabled={busy} aria-label={`Claim ${a.name}`} onClick={onClaim}>Claim</Button>
        ) : (
          <>
            <Progress value={a.value} max={a.target} size="sm" class={styles.bar} />
            <span class={styles.count}>
              {a.value.toLocaleString()} / {a.target.toLocaleString()}
            </span>
          </>
        )}
      </div>
    </li>
  );
}

function Rankings() {
  const { boards, error, load } = useRankings();
  if (!boards) return <Waiting error={error} onRetry={load} />;
  return (
    <div class={styles.boards}>
      {boards.map((board) => (
        <Card key={board.stat} variant="outlined" padding="md">
          <h2 class={styles.name}>{board.name}</h2>
          {board.entries.length === 0 && <p class={styles.muted}>Nobody is on this board yet.</p>}
          <ol class={styles.ranks}>
            {board.entries.map((e) => (
              <li key={`${e.rank}-${e.handle}`} class={e.isMe ? styles.me : undefined}>
                <span class={styles.rank}>{e.rank}</span>
                <span class={styles.who}>
                  {e.handle ?? 'Unknown'}
                  {e.isMe && ' (you)'}
                  <span class={styles.muted}>{[e.title, `Tier ${e.tier}`].filter(Boolean).join(' · ')}</span>
                </span>
                <strong>{e.score.toLocaleString()}</strong>
              </li>
            ))}
          </ol>
          {!board.entries.some((e) => e.isMe) && <p class={styles.muted}>You are not on this board yet.</p>}
        </Card>
      ))}
    </div>
  );
}
