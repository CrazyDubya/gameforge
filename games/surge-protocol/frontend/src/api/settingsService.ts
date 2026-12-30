/** Settings Service - How the game looks to you, and your account */

import type { AuthTokens } from '@/stores/authStore';
import type { ThemeName } from '@/types';
import { api } from './client';

export interface Settings {
  theme: ThemeName;
  textSize: 'normal' | 'large' | 'larger';
  /** 'system' follows the device */
  motion: 'system' | 'reduced';
  /** How long messages stay on the screen */
  messages: 'normal' | 'long' | 'stay';
}

export interface Account {
  email: string;
  displayName: string | null;
  createdAt: string;
  /** Runs the game, so they may see /balance */
  isOperator: boolean;
}

export interface SettingsResponse {
  account: Account;
  /** null until something was changed */
  settings: Partial<Settings> | null;
}

export const settingsService = {
  get: () => api.get<SettingsResponse>('/settings'),
  change: (changes: Partial<Settings>) => api.patch<SettingsResponse>('/settings', changes),
  rename: (displayName: string | null) => api.patch<SettingsResponse>('/settings/account', { displayName }),
  changePassword: (current: string, next: string) => api.post<AuthTokens>('/settings/password', { current, next }),
  signOutOthers: () => api.post<AuthTokens>('/settings/sign-out-others'),
};
