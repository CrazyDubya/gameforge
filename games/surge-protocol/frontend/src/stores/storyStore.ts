/** People and stories of the active character. The menu and the People page share them. */

import { computed, signal } from '@preact/signals';
import { storyService, type KnownPerson, type Story, type StoryOverview, type Stranger } from '@/api/storyService';
import { activeCharacterId } from './authStore';

const state = signal<{ characterId: string; data: StoryOverview } | null>(null);

export const storyError = signal<string | null>(null);

export const storyOverview = computed(() =>
  state.value?.characterId === activeCharacterId.value ? (state.value?.data ?? null) : null
);

export const isKnownPerson = (person: KnownPerson | Stranger): person is KnownPerson => 'standing' in person;

/** How many people have something to tell you. */
export const newsCount = computed(
  () => storyOverview.value?.people.filter((p) => isKnownPerson(p) && p.news).length ?? 0
);

export const isOpen = (story: Story) => story.status === 'active' || story.status === 'ready';

export function setStories(characterId: string, data: StoryOverview): void {
  state.value = { characterId, data };
  storyError.value = null;
}

export async function loadStories(): Promise<void> {
  const characterId = activeCharacterId.value;
  if (!characterId) return;
  try {
    const data = await storyService.get();
    if (activeCharacterId.value === characterId) setStories(characterId, data);
  } catch (err) {
    storyError.value = err instanceof Error ? err.message : 'Failed to load the people you know';
  }
}
