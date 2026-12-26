/**
 * War Theater Store - what the server last said about the faction wars
 */

import { computed, signal } from '@preact/signals';
import type { OperationResult, Theater } from '@/api/factionService';

export const theater = signal<Theater | null>(null);
export const theaterError = signal<string | null>(null);

/** The player's last operation, until the next one */
export const lastOperation = signal<OperationResult | null>(null);

const chosenWarId = signal<string | null>(null);
const chosenObjectiveId = signal<string | null>(null);

/** The chosen war; else the first one the player has a side in; else the first. */
export const selectedWar = computed(() => {
  const wars = theater.value?.wars ?? [];
  return wars.find((w) => w.id === chosenWarId.value) ?? wars.find((w) => w.mySide) ?? wars[0] ?? null;
});

/** The chosen district while it is open; else the one the player's side is closest to taking. */
export const selectedObjective = computed(() => {
  const war = selectedWar.value;
  if (!war) return null;
  const open = war.objectives.filter((o) => !o.capturedBy);
  const missing = (o: (typeof open)[0]) =>
    o.targetPoints - (war.mySide === war.defender.id ? o.defenderPoints : o.attackerPoints);
  return (
    open.find((o) => o.id === chosenObjectiveId.value) ??
    [...open].sort((a, b) => missing(a) - missing(b))[0] ??
    null
  );
});

export function selectWar(id: string): void {
  chosenWarId.value = id;
}

export function selectObjective(id: string): void {
  chosenObjectiveId.value = id;
}

export function clearWarData(): void {
  theater.value = null;
  theaterError.value = null;
  lastOperation.value = null;
  chosenWarId.value = null;
  chosenObjectiveId.value = null;
}
