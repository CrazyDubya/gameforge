/**
 * Combat Page - Pick a fight, fight it, and get patched up after
 */

import { useEffect, useRef } from 'preact/hooks';
import { Link } from 'wouter-preact';
import { Badge, Button, Card, Skeleton } from '@components/ui';
import { useFights, useNow } from '@/hooks';
import type { Fight, FightAction, Fighter, FightOverview, StreetFight, Weapon } from '@/api/combatService';
import styles from './Combat.module.css';

export function Combat() {
  const { overview, fight, error, isBusy, load, start, act, patchUp } = useFights();

  if (!overview) {
    return error ? (
      <Card variant="outlined" padding="lg">
        <p class={styles.error}>{error}</p>
        <Button onClick={load}>Try again</Button>
      </Card>
    ) : (
      <Skeleton variant="card" height="400px" />
    );
  }

  if (fight) return <Arena fight={fight} busy={isBusy} onAct={act} onClose={load} />;
  return <Streets overview={overview} busy={isBusy} onStart={start} onPatchUp={patchUp} />;
}

const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
const OUTCOMES = {
  VICTORY: { label: 'Won', variant: 'success' },
  DEFEAT: { label: 'Lost', variant: 'danger' },
  RETREAT: { label: 'Escaped', variant: 'warning' },
} as const;

function Health({ hp, maxHp, label }: { hp: number; maxHp: number; label: string }) {
  const percent = Math.round((hp / maxHp) * 100);
  return (
    <div class={styles.health}>
      <div
        class={styles.healthBar}
        role="meter"
        aria-label={`${label} health`}
        aria-valuemin={0}
        aria-valuemax={maxHp}
        aria-valuenow={hp}
      >
        <div class={`${styles.healthFill} ${percent <= 30 ? styles.low : ''}`} style={{ width: `${percent}%` }} />
      </div>
      <span class={styles.healthText}>
        {hp}/{maxHp}
      </span>
    </div>
  );
}

// =============================================================================
// BETWEEN FIGHTS
// =============================================================================

interface StreetsProps {
  overview: FightOverview;
  busy: boolean;
  onStart: (encounterId: string) => void;
  onPatchUp: () => void;
}

function Streets({ overview, busy, onStart, onPatchUp }: StreetsProps) {
  const { courier, patchUp, items, encounters, record, history } = overview;
  const now = useNow(10_000);
  const hurt = courier.hp < courier.maxHp;

  return (
    <div class={styles.page}>
      <header class={styles.header}>
        <div>
          <h1 class={styles.title}>Combat</h1>
          <p class={styles.muted}>Some streets charge a toll. You can pay it or you can fight.</p>
        </div>
      </header>

      <div class={styles.content}>
        <section class={styles.fights} aria-label="Street fights">
          {encounters.map((encounter) => (
            <StreetFightCard key={encounter.id} encounter={encounter} now={now} busy={busy} onStart={onStart} />
          ))}
        </section>

        <aside class={styles.sidebar}>
          <Card variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>Condition</h2>
            <Health hp={courier.hp} maxHp={courier.maxHp} label="Your" />
            {hurt && (
              <>
                <Button size="sm" fullWidth disabled={busy} onClick={onPatchUp}>
                  {patchUp.price ? `Patch up (¥${Math.min(patchUp.price, Math.max(courier.credits, 0))})` : 'Patch up'}
                </Button>
                <p class={styles.muted}>Free up to half health, then ¥1 a point.</p>
              </>
            )}
          </Card>

          <Card variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>Loadout</h2>
            <ul class={styles.loadout}>
              {courier.weapons.map((weapon) => (
                <li key={weapon.kind}>
                  <strong>{weapon.name}</strong>
                  <span class={styles.muted}>{describeWeapon(weapon, courier.bonus[weapon.kind])}</span>
                </li>
              ))}
              <li>
                <strong>Armor {courier.armor}</strong>
                <span class={styles.muted}>Taken off every hit</span>
              </li>
              {courier.ability && (
                <li>
                  <strong>{courier.ability.name}</strong>
                  <span class={styles.muted}>{courier.ability.description} Once per fight.</span>
                </li>
              )}
              {items.map((item) => (
                <li key={item.id}>
                  <strong>
                    {item.name} ×{item.quantity}
                  </strong>
                  <span class={styles.muted}>Heals {item.healing}</span>
                </li>
              ))}
            </ul>
            <Link href="/inventory" class={styles.link}>
              Change gear
            </Link>
            {' · '}
            <Link href="/market" class={styles.link}>
              Buy gear
            </Link>
          </Card>

          <Card variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>Record</h2>
            <p class={styles.muted}>
              {record.wins} won, {record.losses} lost, {record.escapes} escaped. {record.dropped} put down.
            </p>
            <ul class={styles.history}>
              {history.map((past) => (
                <li key={past.id}>
                  <Badge size="xs" variant={OUTCOMES[past.outcome].variant}>
                    {OUTCOMES[past.outcome].label}
                  </Badge>
                  <span>{past.name}</span>
                  <span class={styles.muted}>
                    {past.rounds} {past.rounds === 1 ? 'round' : 'rounds'}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}

const describeWeapon = (weapon: Weapon, bonus: number) =>
  `${2 + weapon.damage}–${12 + weapon.damage} damage, ${signed(bonus + weapon.accuracy)} to hit` +
  (weapon.range ? `, range ${weapon.range}` : ', up close');

interface StreetFightCardProps {
  encounter: StreetFight;
  now: number;
  busy: boolean;
  onStart: (encounterId: string) => void;
}

function StreetFightCard({ encounter, now, busy, onStart }: StreetFightCardProps) {
  const wait = encounter.readyAt ? Math.ceil((Date.parse(encounter.readyAt) - now) / 60_000) : 0;
  return (
    <Card variant="outlined" padding="md" class={encounter.locked ? styles.locked : undefined}>
      <div class={styles.fightHeader}>
        <h2 class={styles.fightName}>{encounter.name}</h2>
        <Badge size="xs" variant={encounter.locked ? 'default' : 'algorithm'}>
          Tier {encounter.tier}
        </Badge>
      </div>
      <p class={styles.muted}>{encounter.description}</p>
      <p class={styles.enemies}>
        {encounter.enemies.map((e) => (e.count > 1 ? `${e.count}× ${e.name}` : e.name)).join(', ')}
      </p>
      <div class={styles.fightFooter}>
        <span class={styles.reward}>
          ¥{encounter.credits} · {encounter.xp} XP
          {!encounter.canFlee && <span class={styles.warning}> · No way out</span>}
        </span>
        <Button size="sm" disabled={busy || encounter.locked || wait > 0} onClick={() => onStart(encounter.id)}>
          {encounter.locked ? `Needs Tier ${encounter.tier}` : wait > 0 ? `Back in ${wait} min` : 'Fight'}
        </Button>
      </div>
    </Card>
  );
}

// =============================================================================
// THE FIGHT
// =============================================================================

interface ArenaProps {
  fight: Fight;
  busy: boolean;
  onAct: (action: FightAction) => void;
  onClose: () => void;
}

function Arena({ fight, busy, onAct, onClose }: ArenaProps) {
  const { player, enemies, outcome } = fight;
  const canAct = !busy && !fight.acted && !outcome;

  return (
    <div class={styles.page}>
      <header class={styles.header}>
        <div>
          <h1 class={styles.title}>{fight.name}</h1>
          <p class={styles.muted}>{fight.description}</p>
        </div>
        <Badge variant="algorithm">Round {fight.round}</Badge>
      </header>

      <div class={`${styles.content} ${styles.arena}`}>
        <div class={styles.main}>
          <Board fight={fight} busy={busy} onAct={onAct} />

          {outcome ? (
            <Result fight={fight} onClose={onClose} />
          ) : (
            <Card variant="outlined" padding="md">
              <div class={styles.self}>
                <strong>{player.name}</strong>
                <Health hp={player.hp} maxHp={player.maxHp} label="Your" />
              </div>
              <p class={styles.prompt}>
                {fight.moved ? 'You moved. ' : 'Tap a lit tile to move. '}
                {fight.acted ? 'You acted.' : 'Attack or pick one action.'}
                {player.aiming && ' Aiming: +3 on your next attack.'}
              </p>
              <div class={styles.actions}>
                <Button size="sm" variant="secondary" disabled={!canAct || player.aiming} onClick={() => onAct({ type: 'AIM' })}>
                  Aim
                </Button>
                <Button size="sm" variant="secondary" disabled={!canAct} onClick={() => onAct({ type: 'GUARD' })}>
                  Guard
                </Button>
                {fight.ability && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy || fight.ability.problem !== null}
                    aria-label={`${fight.ability.name}: ${fight.ability.problem ?? fight.ability.description}`}
                    onClick={() => onAct({ type: 'ABILITY' })}
                  >
                    {fight.ability.name}
                  </Button>
                )}
                {fight.items.map((item) => (
                  <Button
                    key={item.id}
                    size="sm"
                    variant="secondary"
                    disabled={!canAct || player.hp >= player.maxHp}
                    onClick={() => onAct({ type: 'ITEM', itemId: item.id })}
                  >
                    {item.name} ×{item.quantity}
                  </Button>
                ))}
                {fight.canFlee && (
                  <Button size="sm" variant="secondary" disabled={!canAct} onClick={() => onAct({ type: 'FLEE' })}>
                    Run ({fight.fleeChance}%)
                  </Button>
                )}
                <Button size="sm" disabled={busy} onClick={() => onAct({ type: 'END' })}>
                  End turn
                </Button>
              </div>
              <p class={styles.muted}>
                {fight.ability && !fight.ability.used && `${fight.ability.name}, once per fight: ${fight.ability.description} `}
                Aim makes your next attack easier to land. Guard makes you harder to hit until your next turn.
                {fight.isMission && ' Running costs 10% of the cargo, and losing costs 25%.'}
              </p>
            </Card>
          )}
        </div>

        <aside class={styles.sidebar}>
          <Card variant="outlined" padding="md">
            <h2 class={styles.sectionTitle}>Enemies</h2>
            <ul class={styles.enemyList}>
              {enemies.map((enemy, i) => (
                <EnemyRow key={enemy.id} enemy={enemy} number={i + 1} fight={fight} busy={busy} onAct={onAct} />
              ))}
            </ul>
          </Card>
          <Log fight={fight} />
        </aside>
      </div>
    </div>
  );
}

function Board({ fight, busy, onAct }: Omit<ArenaProps, 'onClose'>) {
  const { width, height, player, enemies, cover, moves } = fight;
  const tiles = Array.from({ length: width * height }, (_, i) => ({ x: i % width, y: Math.floor(i / width) }));
  const at = (list: Array<{ x: number; y: number }>, p: { x: number; y: number }) =>
    list.some((q) => q.x === p.x && q.y === p.y);

  return (
    <div class={styles.board} style={{ gridTemplateColumns: `repeat(${width}, 1fr)` }} role="group" aria-label="Street map">
      {tiles.map((tile) => {
        const canMove = at(moves, tile);
        const isCover = at(cover, tile);
        const index = enemies.findIndex((e) => e.hp > 0 && e.x === tile.x && e.y === tile.y);
        const isPlayer = player.x === tile.x && player.y === tile.y;
        const token = isPlayer ? 'You' : index >= 0 ? String(index + 1) : null;
        const content = (
          <>
            {isCover && <span class={styles.crate} />}
            {token && (
              <span class={`${styles.token} ${isPlayer ? styles.playerToken : styles.enemyToken}`}>{token}</span>
            )}
          </>
        );
        const className = `${styles.tile} ${isCover ? styles.cover : ''} ${canMove ? styles.reachable : ''}`;
        const name = `column ${tile.x + 1}, row ${tile.y + 1}${isCover ? ', cover' : ''}`;

        return canMove ? (
          <button
            key={`${tile.x}-${tile.y}`}
            type="button"
            class={className}
            disabled={busy}
            aria-label={`Move to ${name}`}
            onClick={() => onAct({ type: 'MOVE', ...tile })}
          >
            {content}
          </button>
        ) : (
          <div key={`${tile.x}-${tile.y}`} class={className} title={isCover ? 'Cover: harder to shoot' : undefined}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

interface EnemyRowProps extends Omit<ArenaProps, 'onClose'> {
  enemy: Fighter;
  number: number;
}

function EnemyRow({ enemy, number, fight, busy, onAct }: EnemyRowProps) {
  const down = enemy.hp <= 0;
  return (
    <li class={down ? styles.down : undefined}>
      <div class={styles.enemyName}>
        <span class={styles.enemyNumber}>{number}</span>
        <strong>{enemy.name}</strong>
        <span class={styles.muted}>{down ? 'Down' : enemy.weapons[0]?.name}</span>
      </div>
      {!down && <Health hp={enemy.hp} maxHp={enemy.maxHp} label={enemy.name} />}
      {!down && !fight.outcome && (
        <div class={styles.attacks}>
          {fight.player.weapons.map((weapon) => {
            const option = fight.attacks.find((a) => a.targetId === enemy.id && a.weapon === weapon.kind);
            return (
              <Button
                key={weapon.kind}
                size="sm"
                variant={option ? 'danger' : 'ghost'}
                disabled={busy || !option}
                aria-label={`Attack ${enemy.name} with the ${weapon.name}, ${option ? `${option.chance}% to hit` : 'out of reach'}`}
                onClick={() => onAct({ type: 'ATTACK', targetId: enemy.id, weapon: weapon.kind })}
              >
                {weapon.name} {option ? `${option.chance}%` : '—'}
              </Button>
            );
          })}
        </div>
      )}
    </li>
  );
}

function Log({ fight }: { fight: Fight }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [fight.log]);

  return (
    <Card variant="outlined" padding="md">
      <h2 class={styles.sectionTitle}>What happened</h2>
      <ol class={styles.log} ref={list} aria-live="polite" tabIndex={0}>
        {fight.log.length === 0 && <li>Nobody has moved yet.</li>}
        {fight.log.map((event, i) => (
          <li
            key={`${event.round}-${i}`}
            class={
              event.kind === 'hit' ? (event.targetId === fight.player.id ? styles.hurt : styles.dealt) : undefined
            }
          >
            <span class={styles.round}>{event.round}</span> {event.text}
          </li>
        ))}
      </ol>
    </Card>
  );
}

const RESULTS = {
  VICTORY: 'You won',
  DEFEAT: 'You went down',
  RETREAT: 'You got away',
} as const;

function Result({ fight, onClose }: { fight: Fight; onClose: () => void }) {
  const { rewards, outcome } = fight;
  if (!outcome) return null;
  return (
    <Card variant="terminal" padding="md">
      <div class={styles.result} role="status">
        <h2 class={styles.resultTitle}>{RESULTS[outcome]}</h2>
        {outcome === 'VICTORY' && rewards && (
          <p>
            {[
              rewards.credits > 0 && `¥${rewards.credits}`,
              `${rewards.xp} XP`,
              ...rewards.items.map((item) => item.name),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        {outcome === 'DEFEAT' && (
          <p>
            An ambulance found you.
            {rewards?.bill ? ` The bill was ¥${rewards.bill}.` : ' You had nothing to pay with, so they left.'}
          </p>
        )}
        {fight.isMission && (
          <p>
            {outcome === 'VICTORY'
              ? 'The way is clear. Your delivery is still waiting.'
              : `The cargo took ${outcome === 'DEFEAT' ? 25 : 10}% damage. You can try the fight again from the mission.`}
          </p>
        )}
        <p class={styles.muted}>
          {fight.damageDealt} damage dealt, {fight.damageTaken} taken, {fight.round}{' '}
          {fight.round === 1 ? 'round' : 'rounds'}.
        </p>
        <div class={styles.actions}>
          {fight.isMission && (
            <Link href="/missions" class={styles.link}>
              Back to the mission
            </Link>
          )}
          <Button size="sm" variant={fight.isMission ? 'secondary' : 'primary'} onClick={onClose}>
            Continue
          </Button>
        </div>
      </div>
    </Card>
  );
}
