import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/api/settingsService', () => ({ settingsService: { get: vi.fn(), change: vi.fn() } }));

const account = { email: 'ghost@example.test', displayName: null, createdAt: '2026-12-01T00:00:00Z' };

// The shared setup only has a stand-in that forgets everything
const kept = new Map<string, string>();
const localStorage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
};
vi.stubGlobal('localStorage', localStorage);

/** Like opening the page: the store reads what this device kept. */
async function open(signedIn = false) {
  vi.resetModules();
  const { settingsService } = await import('@/api/settingsService');
  const { accessToken } = await import('./authStore');
  accessToken.value = signedIn ? 'token' : null;
  return { ...(await import('./settingsStore')), api: vi.mocked(settingsService) };
}

const attribute = (name: string) => document.documentElement.getAttribute(name);

describe('settingsStore', () => {
  beforeEach(() => {
    kept.clear();
    vi.clearAllMocks();
  });

  it('keeps the theme chosen before there were settings', async () => {
    localStorage.setItem('surge-protocol-theme', 'worn-chrome');
    const { settings } = await open();
    expect(settings.value.theme).toBe('worn-chrome');
    expect(attribute('data-theme')).toBe('worn-chrome');
  });

  it('ignores what makes no sense', async () => {
    localStorage.setItem('surge-settings', '{"theme":"pink","textSize":"large","credits":5}');
    const { settings } = await open();
    expect(settings.value).toEqual({ theme: 'neon-decay', textSize: 'large', motion: 'system', messages: 'normal' });
    localStorage.setItem('surge-settings', '{oops');
    expect((await open()).settings.value.textSize).toBe('normal');
  });

  it('shows a change at once and remembers it without an account', async () => {
    const { changeSettings, api } = await open();
    await changeSettings({ motion: 'reduced' });
    expect(attribute('data-motion')).toBe('reduced');
    expect(api.change).not.toHaveBeenCalled();
    expect((await open()).settings.value.motion).toBe('reduced');
  });

  it('takes the look from the account, or keeps its own when there is none', async () => {
    localStorage.setItem('surge-settings', '{"textSize":"large"}');
    const { loadSettings, settings, api } = await open(true);
    api.get.mockResolvedValueOnce({ account, settings: null });
    await loadSettings();
    expect(settings.value.textSize).toBe('large');
    api.get.mockResolvedValueOnce({ account, settings: { textSize: 'larger' } });
    await loadSettings();
    expect(attribute('data-text-size')).toBe('larger');
  });

  it('keeps a change on this device when the account cannot', async () => {
    const { changeSettings, settings, api } = await open(true);
    api.change.mockRejectedValueOnce(new Error('offline'));
    await expect(changeSettings({ textSize: 'large' })).rejects.toThrow('offline');
    expect(settings.value.textSize).toBe('large');
  });

  it('decides how long messages stay', async () => {
    const { changeSettings } = await open();
    const { toast, toasts } = await import('./uiStore');
    vi.useFakeTimers();
    await changeSettings({ messages: 'stay' });
    toast.success('Saved');
    vi.advanceTimersByTime(600_000);
    expect(toasts.value).toHaveLength(1);
    vi.useRealTimers();
  });
});
