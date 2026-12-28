/** Drones of the active character. The menu and the mission tracker look at them too. */

import { computed, signal } from '@preact/signals';
import { droneService, type Hangar } from '@/api/droneService';
import { activeCharacterId } from './authStore';

const state = signal<{ characterId: string; data: Hangar } | null>(null);

export const droneError = signal<string | null>(null);

export const hangar = computed(() =>
  state.value?.characterId === activeCharacterId.value ? (state.value?.data ?? null) : null
);

/** Drones that are back and have something for you */
export const dronesBack = computed(() => hangar.value?.drones.filter((d) => d.errand?.back).length ?? 0);
/** The drone that helps on the job */
export const wingman = computed(() => hangar.value?.drones.find((d) => d.following && d.condition > 0) ?? null);

export function setHangar(characterId: string, data: Hangar): void {
  state.value = { characterId, data };
  droneError.value = null;
}

export async function loadHangar(): Promise<void> {
  const characterId = activeCharacterId.value;
  if (!characterId) return;
  try {
    const data = await droneService.get();
    if (activeCharacterId.value === characterId) setHangar(characterId, data);
  } catch (err) {
    droneError.value = err instanceof Error ? err.message : 'Failed to load your drones';
  }
}
