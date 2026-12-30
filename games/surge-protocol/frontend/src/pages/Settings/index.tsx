/** Settings Page - How the game looks to you, and your account */

import { useEffect, useState } from 'preact/hooks';
import { Link } from 'wouter-preact';
import { Button, Card } from '@components/ui';
import { THEMES } from '@components/layout/ThemeProvider';
import { useSettings } from '@/hooks';
import type { Settings as SettingsValues } from '@/api/settingsService';
import styles from './Settings.module.css';

type State = ReturnType<typeof useSettings>;

const TEXT_SIZES = { normal: 'Normal', large: 'Large', larger: 'Larger' };
const MOTION = { system: 'Same as my device', reduced: 'As little as possible' };
const MESSAGES = { normal: 'A few seconds', long: 'Three times as long', stay: 'Until I close them' };

export function Settings() {
  const state = useSettings();
  const { settings, change, account, error, load } = state;
  return (
    <div class={styles.page}>
      <header class={styles.header}>
        <h1 class={styles.title}>Settings</h1>
        <p class={styles.muted}>They go with your account, so every device you play on looks the same.</p>
      </header>

      <Card variant="outlined" padding="lg">
        <h2 class={styles.heading}>Look</h2>
        <Options name="theme" legend="Theme" value={settings.theme} onChange={change}
          options={THEMES.map((t) => ({ id: t.id, label: t.name, about: t.description }))} />
      </Card>

      <Card variant="outlined" padding="lg">
        <h2 class={styles.heading}>Reading</h2>
        <Options name="textSize" legend="Text size" value={settings.textSize} onChange={change} options={list(TEXT_SIZES)} />
        <Options name="motion" legend="Movement on the screen" value={settings.motion} onChange={change} options={list(MOTION)} />
        <Options name="messages" legend="Messages stay for" value={settings.messages} onChange={change} options={list(MESSAGES)} />
      </Card>

      <Card variant="outlined" padding="lg">
        <h2 class={styles.heading}>Account</h2>
        {account ? (
          <AccountForms state={state} />
        ) : error ? (
          <div class={styles.actions}>
            <span class={styles.muted}>{error}</span>
            <Button size="sm" onClick={load}>Try again</Button>
          </div>
        ) : (
          <p class={styles.muted}>Loading…</p>
        )}
        <div class={styles.actions}>
          <Link href="/select-character" class={styles.link}>Switch character</Link>
          {account?.isOperator && <Link href="/balance" class={styles.link}>Balance report</Link>}
          <Button size="sm" variant="secondary" onClick={state.signOut}>Sign out</Button>
        </div>
      </Card>
    </div>
  );
}

const list = <T extends string>(names: Record<T, string>) =>
  (Object.entries(names) as Array<[T, string]>).map(([id, label]) => ({ id, label }));

interface OptionsProps<K extends keyof SettingsValues> {
  name: K;
  legend: string;
  value: SettingsValues[K];
  options: Array<{ id: SettingsValues[K]; label: string; about?: string }>;
  onChange: (changes: Partial<SettingsValues>) => void;
}

function Options<K extends keyof SettingsValues>({ name, legend, value, options, onChange }: OptionsProps<K>) {
  return (
    <fieldset class={styles.options}>
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.id} class={styles.option}>
          <input type="radio" name={name} checked={o.id === value}
            onChange={() => onChange({ [name]: o.id } as Partial<SettingsValues>)} />
          <span>
            {o.label}
            {o.about && <span class={styles.about}>{o.about}</span>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function AccountForms({ state }: { state: State }) {
  const account = state.account!;
  const [name, setName] = useState(account.displayName ?? '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  useEffect(() => setName(account.displayName ?? ''), [account.displayName]);

  const rename = (e: Event) => {
    e.preventDefault();
    state.rename(name);
  };
  const changePassword = async (e: Event) => {
    e.preventDefault();
    if (!(await state.changePassword(current, next))) return;
    setCurrent('');
    setNext('');
  };

  return (
    <>
      <p class={styles.muted}>
        {account.email}, since {new Date(account.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })}
      </p>
      <form class={styles.form} onSubmit={rename}>
        <label>
          Your name
          <input value={name} maxLength={50} autocomplete="nickname" onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        <Button type="submit" size="sm" disabled={state.isBusy || name.trim() === (account.displayName ?? '')}>Save name</Button>
      </form>
      <form class={styles.form} onSubmit={changePassword}>
        {/* So password managers know which login this is */}
        <input type="email" class="visually-hidden" value={account.email} autocomplete="username" readOnly tabIndex={-1} aria-hidden="true" />
        <label>
          Current password
          <input type="password" value={current} required autocomplete="current-password" onInput={(e) => setCurrent(e.currentTarget.value)} />
        </label>
        <label>
          New password, 8 characters or more
          <input type="password" value={next} required minLength={8} autocomplete="new-password" onInput={(e) => setNext(e.currentTarget.value)} />
        </label>
        <Button type="submit" size="sm" disabled={state.isBusy || !current || next.length < 8}>Change password</Button>
      </form>
      <p class={styles.muted}>A new password signs out your other devices. You can also do just that:</p>
      <div class={styles.actions}>
        <Button size="sm" variant="secondary" disabled={state.isBusy} onClick={state.signOutOthers}>Sign out other devices</Button>
      </div>
    </>
  );
}
