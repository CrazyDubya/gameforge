import { useEffect } from 'preact/hooks';
import type { ThemeName } from '@/types';
import { accessToken } from '@/stores/authStore';
import { changeSettings, loadSettings, settings } from '@/stores/settingsStore';

/** The themes to choose from */
export const THEMES: readonly {
  id: ThemeName;
  name: string;
  tier: 1 | 2;
  description: string;
}[] = [
  {
    id: 'neon-decay',
    name: 'Neon Decay',
    tier: 1,
    description: 'Blade Runner noir with magenta/cyan neon',
  },
  {
    id: 'terminal-noir',
    name: 'Terminal Noir',
    tier: 1,
    description: 'CRT terminal aesthetic, green-on-black',
  },
  {
    id: 'algorithm-vision',
    name: 'Algorithm Vision',
    tier: 1,
    description: 'HUD/surveillance UI with cyan data',
  },
  {
    id: 'brutalist-cargo',
    name: 'Brutalist Cargo',
    tier: 2,
    description: 'Industrial shipping, caution tape',
  },
  {
    id: 'worn-chrome',
    name: 'Worn Chrome',
    tier: 2,
    description: 'Used future with stickers and scratches',
  },
  {
    id: 'blood-circuit',
    name: 'Blood Circuit',
    tier: 2,
    description: 'Aggressive red/black, for the shadows',
  },
  {
    id: 'ghost-protocol',
    name: 'Ghost Protocol',
    tier: 2,
    description: 'Ethereal pale blues, you were never here',
  },
] as const;

/** Loads your settings after login. The store puts them on the document. */
export function ThemeProvider({ children }: { children: preact.ComponentChildren }) {
  const isSignedIn = !!accessToken.value;
  useEffect(() => {
    if (isSignedIn) loadSettings();
  }, [isSignedIn]);
  return <>{children}</>;
}

export function useTheme() {
  return {
    theme: settings.value.theme,
    // This device has it either way; the settings page reports trouble
    setTheme: (theme: ThemeName) => void changeSettings({ theme }).catch(() => {}),
  };
}
