/** Achievements of the active character. The menu, the Character page and the Achievements page share them. */

import { computed, signal } from '@preact/signals';
import { achievementService, type Achievements } from '@/api/achievementService';
import { activeCharacterId } from './authStore';
import { toast } from './uiStore';

const state = signal<{ characterId: string; data: Achievements } | null>(null);

export const achievementError = signal<string | null>(null);

export const achievements = computed(() =>
  state.value?.characterId === activeCharacterId.value ? (state.value?.data ?? null) : null
);

export const readyCount = computed(() => achievements.value?.achievements.filter((a) => a.ready).length ?? 0);

/** Keep a new state, and announce what was reached since the last one. */
export function setAchievements(characterId: string, data: Achievements): void {
  const before = state.value?.characterId === characterId ? state.value.data : null;
  state.value = { characterId, data };
  achievementError.value = null;
  if (!before) return;
  for (const a of data.achievements) {
    if (a.ready && !before.achievements.find((b) => b.code === a.code)?.ready) {
      toast.success(`Achievement reached: ${a.name}`);
    }
  }
}

let running: { characterId: string; request: Promise<void> } | null = null;
let again = false;

/** Several parts of a page can ask at once. One request runs, and at most one more after it. */
export function loadAchievements(): Promise<void> {
  const characterId = activeCharacterId.value;
  if (!characterId) return Promise.resolve();
  if (running?.characterId === characterId) {
    again = true;
    return running.request;
  }
  const request = (async () => {
    try {
      do {
        again = false;
        const data = await achievementService.get();
        if (activeCharacterId.value !== characterId) return;
        setAchievements(characterId, data);
      } while (again);
    } catch (err) {
      achievementError.value = err instanceof Error ? err.message : 'Failed to load achievements';
    } finally {
      if (running?.characterId === characterId) running = null;
    }
  })();
  running = { characterId, request };
  return request;
}
