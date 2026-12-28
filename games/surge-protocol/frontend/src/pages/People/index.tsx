/**
 * People Page - Who you know, what they ask of you, and talking to them
 */

import { useEffect, useRef } from 'preact/hooks';
import { Link, useRoute } from 'wouter-preact';
import { Badge, Button, Card, Progress, Skeleton } from '@components/ui';
import { useConversation } from '@/hooks';
import type { KnownPerson, Story, Stranger } from '@/api/storyService';
import { isKnownPerson, isOpen, loadStories, storyError, storyOverview } from '@/stores/storyStore';
import styles from './People.module.css';

export function People() {
  const [, params] = useRoute('/people/:code?');
  const code = params?.code?.toUpperCase();

  useEffect(() => {
    if (!code) loadStories();
  }, [code]);

  const overview = storyOverview.value;
  if (!overview) {
    if (!storyError.value) return <Skeleton variant="card" height="400px" />;
    return <Failed error={storyError.value} onRetry={loadStories} />;
  }

  if (code) {
    const person = overview.people.find((p) => p.code === code);
    if (person && isKnownPerson(person)) {
      return <Talk key={code} person={person} stories={overview.stories.filter((s) => s.person === person.name && isOpen(s))} />;
    }
    return (
      <div class={styles.page}>
        <Back />
        <Card variant="outlined" padding="lg">
          <p class={styles.muted}>{person && 'hint' in person ? `You have not met ${person.name}. ${person.hint}` : 'There is nobody by that name.'}</p>
        </Card>
      </div>
    );
  }

  const open = overview.stories.filter(isOpen);
  const over = overview.stories.filter((s) => !isOpen(s));
  return (
    <div class={styles.page}>
      <header class={styles.header}>
        <h1 class={styles.title}>People</h1>
        <p class={styles.muted}>The city runs on packages. You get through it on who picks up when you call.</p>
      </header>
      <ul class={styles.grid}>
        {overview.people.map((p) => (
          <li key={p.code}>{isKnownPerson(p) ? <PersonCard person={p} /> : <StrangerCard person={p} />}</li>
        ))}
      </ul>
      <section>
        <h2 class={styles.section}>Stories</h2>
        {open.length === 0 && (
          <p class={styles.muted}>
            {over.length === 0 ? 'Nobody has asked you for anything yet. Go and talk to someone.' : 'Nobody needs you right now. That will change.'}
          </p>
        )}
        <ul class={styles.grid}>
          {open.map((s) => <li key={s.code}><StoryCard story={s} /></li>)}
        </ul>
      </section>
      {over.length > 0 && (
        <section>
          <h2 class={styles.section}>Behind you</h2>
          <ul class={styles.past}>
            {over.map((s) => (
              <li key={s.code}>
                <span class={s.status === 'done' ? styles.good : styles.bad}>{s.status === 'done' ? '✓' : '✕'}</span>
                <strong>{s.name}</strong>
                <span class={styles.muted}>{s.status === 'done' ? s.person : `${s.person}. It went wrong.`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const Back = () => <Link href="/people" class={styles.back}>← People</Link>;

function Failed({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <Card variant="outlined" padding="lg">
      <p class={styles.muted}>{error}</p>
      <Button size="sm" onClick={onRetry}>Try again</Button>
    </Card>
  );
}

function Standing({ person: p }: { person: KnownPerson }) {
  return (
    <div class={styles.standing}>
      <span class={p.standing < 0 ? styles.bad : styles.stage}>{p.stage}</span>
      <Progress value={Math.max(p.standing, 0)} max={100} size="sm" class={styles.bar} />
      <span class={styles.count}>{p.standing}{p.nextStageAt !== null && ` / ${p.nextStageAt}`}</span>
    </div>
  );
}

function PersonCard({ person: p }: { person: KnownPerson }) {
  return (
    <article class={`${styles.card} ${p.news ? styles.news : ''}`}>
      <div class={styles.cardHead}>
        <h2 class={styles.name}>{p.name}</h2>
        {p.news ? <Badge size="xs" variant="success">Wants to talk</Badge> : p.talking && <Badge size="xs">Waiting for you</Badge>}
      </div>
      <p class={styles.role}>{p.role}</p>
      <p class={styles.muted}>{p.about}</p>
      <Standing person={p} />
      <p class={p.perk.active ? styles.good : styles.muted}>
        {p.perk.active ? `✓ ${p.perk.text}` : `At ${p.perk.at}: ${p.perk.text}`}
      </p>
      <Link href={`/people/${p.code.toLowerCase()}`} class={styles.talk} aria-label={`Talk to ${p.name}`}>
        {p.talking ? 'Keep talking' : 'Talk'}
      </Link>
    </article>
  );
}

function StrangerCard({ person: p }: { person: Stranger }) {
  return (
    <article class={`${styles.card} ${styles.stranger}`}>
      <h2 class={styles.name}>{p.name}</h2>
      <p class={styles.role}>{p.role}</p>
      <p class={styles.muted}>You have not met. {p.hint}</p>
    </article>
  );
}

function StoryCard({ story: s }: { story: Story }) {
  const reward = [s.reward.xp > 0 && `${s.reward.xp} XP`, s.reward.credits > 0 && `¥${s.reward.credits}`].filter(Boolean);
  // Steps are done in order; the first open one is what to do now
  const now = s.steps.findIndex((step) => step.value < step.target);
  return (
    <article class={`${styles.card} ${s.status === 'ready' ? styles.news : ''}`}>
      <div class={styles.cardHead}>
        <h3 class={styles.name}>{s.name}</h3>
        <span class={styles.role}>{s.person}</span>
      </div>
      <p class={styles.muted}>{s.summary}</p>
      <ol class={styles.steps}>
        {s.steps.map((step, i) => {
          const done = step.value >= step.target;
          return (
            <li key={step.text} class={done ? styles.good : i === now ? styles.now : styles.muted}>
              <span aria-hidden="true">{done ? '✓' : i === now ? '▸' : '·'}</span>
              <span>{step.text}</span>
              {step.target > 1 && <span class={styles.count}>{step.value} / {step.target}</span>}
            </li>
          );
        })}
      </ol>
      <p class={styles.reward}>{reward.join(' · ')}</p>
    </article>
  );
}

/** Text in [brackets] is what happens; the rest is spoken. */
function Line({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]*\])/).filter((part) => part.trim()).map((part, i) =>
        part.startsWith('[') ? <em key={i} class={styles.action}>{part.slice(1, -1)} </em> : <span key={i}>{part}</span>
      )}
    </>
  );
}

function Talk({ person, stories }: { person: KnownPerson; stories: Story[] }) {
  const { conversation, said, error, isBusy, talk, say } = useConversation(person.code);
  const end = useRef<HTMLDivElement>(null);
  const answered = said.some((s) => s.by === 'you');

  // Keep the newest line in view, but do not scroll when the page opens
  useEffect(() => {
    if (answered) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [said]);

  return (
    <div class={styles.page}>
      <Back />
      <header class={styles.header}>
        <h1 class={styles.title}>{person.name}</h1>
        <p class={styles.muted}>{person.role}</p>
        <Standing person={person} />
      </header>
      {error && <Failed error={error} onRetry={talk} />}
      {!conversation && !error && <Skeleton variant="card" height="240px" />}
      {conversation && (
        <>
          <div class={styles.lines} role="log" aria-label={`Conversation with ${person.name}`}>
            {said.map((s, i) => (
              <p key={i} class={s.by === 'them' ? styles.them : s.by !== 'game' ? styles.you : s.good ? styles.eventGood : styles.eventBad}>
                {s.by === 'game' ? s.text : <Line text={s.text} />}
              </p>
            ))}
          </div>
          {conversation.options.length > 0 ? (
            <ul class={styles.options}>
              {conversation.options.map((o) => (
                <li key={o.id}>
                  <button type="button" class={styles.option} disabled={isBusy || !o.affordable} onClick={() => say(o)}>
                    <span><Line text={o.text} /></span>
                    {o.check && <span class={styles.chance}>{o.check.name} {o.check.chance}%</span>}
                    {o.cost > 0 && (
                      <span class={o.affordable ? styles.reward : styles.bad}>
                        ¥{o.cost.toLocaleString()}{!o.affordable && ' (you do not have it)'}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div class={styles.over}>
              <span class={styles.muted}>That is all for now.</span>
              <Button size="sm" variant="secondary" disabled={isBusy} onClick={talk}>Talk again</Button>
            </div>
          )}
          <div ref={end} />
        </>
      )}
      {stories.map((s) => <StoryCard key={s.code} story={s} />)}
    </div>
  );
}
