/** useSettings - Change how the game looks, and look after your account */

import { useEffect, useState } from 'preact/hooks';
import { authService } from '@/api/authService';
import { settingsService, type Settings } from '@/api/settingsService';
import { setTokens } from '@/stores/authStore';
import { account, changeSettings, loadSettings, renameAccount, settings, settingsError } from '@/stores/settingsStore';
import { toast } from '@/stores/uiStore';

export function useSettings() {
  const [isBusy, setBusy] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  /** Returns whether it worked. */
  const run = async (request: () => Promise<void>, done?: string): Promise<boolean> => {
    if (isBusy) return false;
    setBusy(true);
    try {
      await request();
      if (done) toast.success(done);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That did not work');
      return false;
    } finally {
      setBusy(false);
    }
  };

  return {
    settings: settings.value,
    account: account.value,
    error: settingsError.value,
    isBusy,
    load: loadSettings,
    // Not one at a time: every change shows at once
    change: (changes: Partial<Settings>) =>
      changeSettings(changes).catch(() => toast.warning('This device keeps it, but your account could not. Try again later.')),
    rename: (name: string) =>
      run(() => renameAccount(name.trim() || null), name.trim() ? `Hello, ${name.trim()}.` : 'Name removed.'),
    changePassword: (current: string, next: string) =>
      run(async () => setTokens(await settingsService.changePassword(current, next)), 'Password changed. Other devices are signed out within the hour.'),
    signOutOthers: () =>
      run(async () => setTokens(await settingsService.signOutOthers()), 'Other devices are signed out within the hour.'),
    signOut: () => authService.logout(),
  };
}
