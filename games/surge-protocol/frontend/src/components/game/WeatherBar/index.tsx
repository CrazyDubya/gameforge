/** The weather now, what it does to a delivery, and what comes next. */

import type { Weather } from '@/stores/missionStore';
import { useNow } from '@/hooks/useNow';
import { WEATHER_ICONS, type WeatherType } from '@/stores/worldClockStore';
import styles from './WeatherBar.module.css';

const icon = (code: string) => WEATHER_ICONS[code as WeatherType];
const minutesTo = (time: string, now: number) => Math.max(1, Math.ceil((Date.parse(time) - now) / 60_000));

export function WeatherBar({ weather }: { weather: Weather }) {
  const now = useNow(15_000);
  return (
    <section class={styles.bar} aria-label="Weather">
      <span class={styles.icon} aria-hidden="true">{icon(weather.code)}</span>
      <div class={styles.now}>
        <strong>{weather.name} for {minutesTo(weather.until, now)} more min</strong>
        <span class={styles.muted}>
          {weather.effects.length ? weather.effects.join(' · ') : `${weather.mood} Nothing in your way.`}
        </span>
        <span class={styles.muted}>A delivery keeps the weather it starts in.</span>
      </div>
      <ol class={styles.next} aria-label="Forecast">
        {weather.forecast.slice(0, 3).map((f) => (
          <li key={f.from}>
            <span>in {minutesTo(f.from, now)} min</span>
            <span><span aria-hidden="true">{icon(f.code)}</span> {f.name}</span>
            <span class={f.pay ? styles.good : undefined}>{f.pay ? `+${Math.round(f.pay * 100)}% pay` : 'Normal pay'}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
