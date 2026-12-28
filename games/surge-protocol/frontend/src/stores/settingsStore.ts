/**
 * Settings Store - How the game looks to you
 *
 * Kept on this device so the page looks right before anything loads, and in the
 * account so other devices look the same.
 */

import { effect, signal } from '@preact/signals';
import { settingsService, type Account, type Settings, type SettingsResponse } from '@/api/settingsService';
import { accessToken } from './authStore';

const STORAGE_KEY = 'surge-settings';
const OLD_THEME_KEY = 'surge-protocol-theme';

const DEFAULTS: Settings = { theme: 'neon-decay', textSize: 'normal', motion: 'system', messages: 'normal' };

/** The values each setting can have, to ignore anything else in storage. */
export const CHOICES: { [K in keyof Settings]: readonly Settings[K][] } = {
  theme: [
    'neon-decay', 'terminal-noir', 'algorithm-vision', 'brutalist-cargo', 'worn-chrome', 'blood-circuit', 'ghost-protocol',
  ],
  textSize: ['normal', 'large', 'larger'],
  motion: ['system', 'reduced'],
  messages: ['normal', 'long', 'stay'],
};

function clean(value: unknown): Partial<Settings> {
  if (typeof value !== 'object' || value === null) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([key, v]) => (CHOICES[key as keyof Settings] as readonly unknown[] | undefined)?.includes(v))
  );
}

function stored(): Settings {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return { ...DEFAULTS, ...clean(saved ? JSON.parse(saved) : { theme: localStorage.getItem(OLD_THEME_KEY) }) };
  } catch {
    return DEFAULTS;
  }
}

export const settings = signal<Settings>(stored());
export const account = signal<Account | null>(null);
export const settingsError = signal<string | null>(null);

effect(() => {
  const { theme, textSize, motion } = settings.value;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-text-size', textSize);
  root.setAttribute('data-motion', motion);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings.value));
  } catch {
    // Private mode: it lasts until the page closes
  }
});

function receive(data: SettingsResponse): void {
  account.value = data.account;
  settingsError.value = null;
}

export async function loadSettings(): Promise<void> {
  if (!accessToken.value) return;
  try {
    const data = await settingsService.get();
    receive(data);
    settings.value = { ...settings.value, ...clean(data.settings) };
  } catch (err) {
    settingsError.value = err instanceof Error ? err.message : 'Failed to load your settings';
  }
}

/** Shows at once. Throws when the account could not keep it. */
export async function changeSettings(changes: Partial<Settings>): Promise<void> {
  settings.value = { ...settings.value, ...changes };
  if (accessToken.value) receive(await settingsService.change(changes));
}

export async function renameAccount(name: string | null): Promise<void> {
  receive(await settingsService.rename(name));
}
