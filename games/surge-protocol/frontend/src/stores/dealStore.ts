/** Contracts and loans of the active character. The menu, the board and the market share them. */

import { computed, signal } from '@preact/signals';
import { contractService, type Deals } from '@/api/contractService';
import { activeCharacterId } from './authStore';

const state = signal<{ characterId: string; data: Deals } | null>(null);

export const dealError = signal<string | null>(null);

export const deals = computed(() =>
  state.value?.characterId === activeCharacterId.value ? (state.value?.data ?? null) : null
);

export const lateLoans = computed(() => deals.value?.loans.filter((l) => l.late).length ?? 0);
export const activeContracts = computed(() => deals.value?.contracts.filter((c) => c.active).length ?? 0);

export function setDeals(characterId: string, data: Deals): void {
  state.value = { characterId, data };
  dealError.value = null;
}

export async function loadDeals(): Promise<void> {
  const characterId = activeCharacterId.value;
  if (!characterId) return;
  try {
    const data = await contractService.get();
    if (activeCharacterId.value === characterId) setDeals(characterId, data);
  } catch (err) {
    dealError.value = err instanceof Error ? err.message : 'Failed to load your contracts and loans';
  }
}
