import { useEffect, useRef, useState } from 'preact/hooks';
import type { Mission } from '@/types';
import type { MissionCheckpoint, StepResult } from '@/stores/missionStore';
import { Card, Badge, Button } from '@components/ui';
import styles from './ActiveMissionTracker.module.css';

export interface ActiveMissionTrackerProps {
  mission: Mission;
  steps: MissionCheckpoint[];
  cargoCondition?: number;
  lastResult?: StepResult | null;
  /** The weather the run started in */
  weather?: { name: string; effects: string[] };
  /** The drone that came along */
  helper?: { name: string; help: string } | null;
  busy?: boolean;
  onStep: (step: MissionCheckpoint) => void;
  onComplete: () => void;
  onAbandon: () => void;
  /** Called once when the countdown reaches zero */
  onExpire?: () => void;
}

const TYPE_ICONS: Record<string, string> = {
  delivery: '◈',
  extraction: '⬡',
  infiltration: '◇',
  sabotage: '⬢',
  courier: '▷',
  escort: '◆',
};

const STEP_ACTIONS: Record<string, string> = {
  REACH_LOCATION: 'Go',
  INTERACT: 'Do it',
  SKILL_CHECK: 'Attempt',
  WAIT: 'Wait',
  STEALTH: 'Sneak',
  COMBAT: 'Fight',
};

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Seconds until the deadline, updated every second. */
function useCountdown(deadline: string | undefined, onExpire?: () => void): number | null {
  const secondsLeft = () =>
    deadline ? Math.max(0, Math.ceil((new Date(deadline).getTime() - Date.now()) / 1000)) : null;
  const [remaining, setRemaining] = useState(secondsLeft);
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    setRemaining(secondsLeft());
    if (!deadline) return;
    const timer = setInterval(() => {
      const left = secondsLeft();
      setRemaining(left);
      if (left === 0) {
        clearInterval(timer);
        // The server closes the mission just after the deadline, not on it
        setTimeout(() => expire.current?.(), 1000);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  return remaining;
}

function describeResult({ step, success, details }: StepResult): string {
  const roll = details?.roll as number[] | undefined;
  if (typeof details?.message === 'string') return details.message;
  if (!roll) return success ? `Done: ${step}` : `Failed: ${step}`;

  const bonus = Number(details?.totalBonus ?? 0);
  const sum = `${roll.join(' + ')} ${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)}`;
  const damage = Number(details?.cargoDamage ?? 0);
  const drone = details?.drone as { name: string; bonus: number; damage: number } | null | undefined;
  const help = drone
    ? drone.damage ? ` ${drone.name} lost ${drone.damage}% condition.` : drone.bonus ? ` ${drone.name} helped.` : ''
    : '';
  return success
    ? `Passed: ${step}. Rolled ${sum}.${help}`
    : `Failed: ${step}. Rolled ${sum}.${damage ? ` The cargo took ${damage}% damage.` : ''}${help} Try again.`;
}

export function ActiveMissionTracker({
  mission,
  steps,
  cargoCondition = 100,
  lastResult,
  weather,
  helper,
  busy = false,
  onStep,
  onComplete,
  onAbandon,
  onExpire,
}: ActiveMissionTrackerProps) {
  const remaining = useCountdown(mission.deadline, onExpire);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  const isUrgent = remaining !== null && remaining < 300;
  const current = steps.find((s) => !s.isCompleted && !s.isOptional);
  const done = steps.filter((s) => s.isCompleted).length;

  return (
    <Card variant="terminal" padding="none" class={styles.tracker}>
      <div class={styles.header}>
        <div class={styles.headerLeft}>
          <span class={styles.statusIcon}>◎</span>
          <span class={styles.statusText}>Mission Active</span>
        </div>
        <Badge variant="algorithm" size="xs">
          {TYPE_ICONS[mission.type]} {mission.type}
        </Badge>
      </div>

      <div class={styles.content}>
        <h3 class={styles.title}>{mission.title}</h3>

        {remaining !== null && (
          <div class={`${styles.timer} ${isUrgent ? styles.urgent : ''}`}>
            <span class={styles.timerIcon}>⏱</span>
            <span class={styles.timerValue} role="timer" aria-label="Time remaining">
              {formatTime(remaining)}
            </span>
          </div>
        )}

        <div class={styles.progress}>
          <div class={styles.progressRow}>
            <div class={styles.progressLabel}>
              <span class={styles.progressLabelText}>Cargo condition</span>
              <span class={styles.progressLabelValue}>{cargoCondition}%</span>
            </div>
            <div class={styles.progressBar}>
              <div
                class={`${styles.progressFill} ${cargoCondition < 50 ? styles.urgent : styles.distance}`}
                style={{ width: `${cargoCondition}%` }}
              />
            </div>
          </div>
        </div>

        {!!weather?.effects.length && (
          <p class={styles.helper}>{weather.name}. {weather.effects.filter((e) => !e.startsWith('Drone')).join(', ')}.</p>
        )}
        {mission.extra && cargoCondition === 100 && (
          <p class={styles.helper}>Deliver it undamaged for a {mission.extra}.</p>
        )}
        {helper && <p class={styles.helper}>{helper.name} is with you. {helper.help}.</p>}

        <div class={styles.objectives}>
          <span class={styles.objectivesLabel}>
            Objectives {done}/{steps.length}
          </span>
          {steps.map((step) => {
            const isCurrent = step.id === current?.id;
            const canAttempt = isCurrent || (step.isOptional && !step.isCompleted);
            const status = step.isCompleted ? 'complete' : isCurrent ? 'current' : 'pending';
            return (
              <div key={step.id} class={`${styles.objective} ${styles[status]}`}>
                <span class={styles.objectiveIcon}>
                  {step.isCompleted ? '✓' : isCurrent ? '◎' : '○'}
                </span>
                <div class={styles.objectiveText}>
                  {step.name}
                  {step.isOptional && ' (optional)'}
                  {isCurrent && (
                    <span class={styles.objectiveHint}>
                      {step.description}
                      {step.successChance !== undefined && ` ${step.successChance}% chance.`}
                    </span>
                  )}
                </div>
                {canAttempt && (
                  <Button size="sm" disabled={busy} onClick={() => onStep(step)}>
                    {STEP_ACTIONS[step.type ?? ''] ?? 'Do it'}
                  </Button>
                )}
              </div>
            );
          })}
        </div>

        <p
          class={`${styles.result} ${lastResult?.success === false ? styles.resultFailed : ''}`}
          aria-live="polite"
        >
          {lastResult && describeResult(lastResult)}
        </p>

        <div class={styles.reward}>
          <span class={styles.rewardLabel}>Reward</span>
          <span class={styles.rewardValue}>¥{mission.reward.credits.toLocaleString()}</span>
          {!!mission.reward.xp && <span class={styles.rewardValue}>+{mission.reward.xp} XP</span>}
        </div>

        {confirmAbandon ? (
          <div class={styles.actions}>
            <Button variant="danger" size="sm" disabled={busy} onClick={onAbandon}>
              Abandon and lose rating
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmAbandon(false)}>
              Keep going
            </Button>
          </div>
        ) : (
          <div class={styles.actions}>
            {!current && (
              <Button variant="success" size="sm" disabled={busy} onClick={onComplete}>
                Collect Payment
              </Button>
            )}
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmAbandon(true)}>
              Abandon
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
