/** The attributes, skills and track tabs of the Character page */

import { useState } from 'preact/hooks';
import { Badge, Button, Card, Skeleton } from '@components/ui';
import type { ProgressionState } from '@/hooks';
import type { Path, Progression, Track } from '@/api/progressionService';
import styles from './Growth.module.css';

type Props = { state: ProgressionState };

/** Show a tab once the data is there. */
function Loaded({ state, children }: Props & { children: (p: Progression) => preact.JSX.Element }) {
  if (state.progression) return children(state.progression);
  if (!state.error) return <Skeleton variant="card" height="300px" />;
  return (
    <Card variant="outlined" padding="md">
      <p class={styles.muted}>{state.error}</p>
      <Button size="sm" onClick={state.load}>Try again</Button>
    </Card>
  );
}

function Points({ count, kind, progression }: { count: number; kind: 'skill' | 'attribute'; progression: Progression }) {
  const { nextTier, xp } = progression;
  const gain = kind === 'skill' ? nextTier?.skillPoints : nextTier?.attributePoints;
  return (
    <p class={styles.points}>
      <strong class={count > 0 ? styles.available : undefined}>
        {count} {kind} {count === 1 ? 'point' : 'points'} to spend.
      </strong>{' '}
      {nextTier && xp.next !== null && (
        <span class={styles.muted}>
          Tier {nextTier.tier} brings {gain} more, in {(xp.next - xp.total).toLocaleString()} XP.
        </span>
      )}
    </p>
  );
}

export function AttributesTab({ state }: Props) {
  return (
    <Loaded state={state}>
      {(p) => (
        <section>
          <Points count={p.points.attribute} kind="attribute" progression={p} />
          <ul class={styles.list}>
            {p.attributes.map((a) => (
              <li key={a.code} class={styles.row}>
                <span class={styles.value}>{a.value}</span>
                <div class={styles.text}>
                  <strong>{a.name}</strong>
                  <p class={styles.muted}>{a.uses.length ? `Helps: ${a.uses.join(', ')}` : 'Nothing uses this yet'}</p>
                </div>
                {a.uses.length > 0 && (
                  <Button
                    size="sm"
                    variant={p.points.attribute > 0 && a.value < a.max ? 'primary' : 'ghost'}
                    disabled={state.isBusy || p.points.attribute < 1 || a.value >= a.max}
                    aria-label={`Train ${a.name}`}
                    onClick={() => state.trainAttribute(a.code, a.name)}
                  >
                    {a.value >= a.max ? 'Max' : 'Train'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <p class={styles.muted}>Skill checks and attacks get better with every second point: at 6, 8 and 10.</p>
        </section>
      )}
    </Loaded>
  );
}

export function SkillsTab({ state }: Props) {
  return (
    <Loaded state={state}>
      {(p) => (
        <section>
          <Points count={p.points.skill} kind="skill" progression={p} />
          <ul class={styles.list}>
            {p.skills.map((s) => {
              const capped = s.level >= s.cap;
              return (
                <li key={s.code} class={styles.row}>
                  <span class={styles.value}>{s.level}</span>
                  <div class={styles.text}>
                    <strong>{s.name}</strong>
                    {s.bonus > 0 && <Badge size="xs" variant="algorithm">+{s.bonus} from your track</Badge>}
                    <p class={styles.muted}>
                      {s.description} {s.attribute && `Uses ${s.attribute}.`}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={p.points.skill > 0 && !capped ? 'primary' : 'ghost'}
                    disabled={state.isBusy || p.points.skill < 1 || capped}
                    aria-label={`Train ${s.name}`}
                    onClick={() => state.trainSkill(s.code, s.name)}
                  >
                    {!capped ? 'Train' : s.level >= s.maxLevel ? 'Mastered' : `Needs Tier ${s.level + 1}`}
                  </Button>
                </li>
              );
            })}
          </ul>
          <p class={styles.muted}>Each level adds 1 to every roll with that skill. A skill cannot be higher than your tier.</p>
        </section>
      )}
    </Loaded>
  );
}

const bonusText = (path: Path) => path.bonuses.map((b) => `+${b.amount} ${b.skill}`).join(', ');

export function TrackTab({ state }: Props) {
  return (
    <Loaded state={state}>
      {(p) => {
        const mine = p.tracks.find((t) => t.id === p.trackId);
        return mine ? <MyTrack track={mine} progression={p} state={state} /> : <ChooseTrack progression={p} state={state} />;
      }}
    </Loaded>
  );
}

function ChooseTrack({ progression: p, state }: { progression: Progression; state: ProgressionState }) {
  return (
    <section>
      <p class={styles.points}>
        {p.tier < p.trackTier
          ? `You choose a track at Tier ${p.trackTier}. Until then, look around.`
          : 'Choose how you work. You can only do this once.'}
      </p>
      <div class={styles.paths}>
        {p.tracks.map((t) => (
          <PathCard
            key={t.id}
            path={t}
            ability={t.ability}
            locked={p.tier < p.trackTier ? `Needs Tier ${p.trackTier}` : null}
            busy={state.isBusy}
            onChoose={() => state.chooseTrack(t.id, t.name)}
          />
        ))}
      </div>
    </section>
  );
}

function MyTrack({ track, progression: p, state }: { track: Track; progression: Progression; state: ProgressionState }) {
  const chosen = track.specializations.find((s) => s.id === p.specializationId);
  return (
    <section>
      <Card variant="outlined" padding="md">
        <h2 class={styles.name}>{track.name}</h2>
        <PathText path={track} ability={track.ability} />
      </Card>
      <h3 class={styles.heading}>{chosen ? 'Your specialization' : 'Specializations'}</h3>
      {!chosen && (
        <p class={styles.points}>
          {p.tier < p.specializationTier ? `You choose one at Tier ${p.specializationTier}.` : 'You can only choose once.'}
        </p>
      )}
      <div class={styles.paths}>
        {chosen ? (
          <Card variant="outlined" padding="md">
            <h2 class={styles.name}>{chosen.name}</h2>
            <PathText path={chosen} />
          </Card>
        ) : (
          track.specializations.map((s) => (
            <PathCard
              key={s.id}
              path={s}
              locked={p.tier < p.specializationTier ? `Needs Tier ${p.specializationTier}` : null}
              busy={state.isBusy}
              onChoose={() => state.chooseSpecialization(s.id, s.name)}
            />
          ))
        )}
      </div>
    </section>
  );
}

function PathText({ path, ability }: { path: Path; ability?: Track['ability'] }) {
  return (
    <>
      <p class={styles.tagline}>{path.tagline}</p>
      {path.description && <p class={styles.muted}>{path.description}</p>}
      <p class={styles.bonus}>{bonusText(path)}</p>
      {ability && (
        <p class={styles.muted}>
          <strong class={styles.ability}>{ability.name}</strong> {ability.description} Once per fight.
        </p>
      )}
    </>
  );
}

interface PathCardProps {
  path: Path;
  ability?: Track['ability'];
  locked: string | null;
  busy: boolean;
  onChoose: () => void;
}

/** Choosing is permanent, so it takes a second click. */
function PathCard({ path, ability, locked, busy, onChoose }: PathCardProps) {
  const [sure, setSure] = useState(false);
  return (
    <Card variant="outlined" padding="md" class={styles.path}>
      <h2 class={styles.name}>{path.name}</h2>
      <PathText path={path} ability={ability} />
      <div class={styles.choose}>
        {sure ? (
          <>
            <Button size="sm" disabled={busy} onClick={onChoose}>Yes, for good</Button>
            <Button size="sm" variant="ghost" onClick={() => setSure(false)}>Not yet</Button>
          </>
        ) : (
          <Button size="sm" variant="secondary" disabled={busy || locked !== null} aria-label={locked ? `${path.name}: ${locked}` : `Choose ${path.name}`} onClick={() => setSure(true)}>
            {locked ?? 'Choose'}
          </Button>
        )}
      </div>
    </Card>
  );
}
