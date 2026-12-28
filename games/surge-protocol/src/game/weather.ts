/**
 * Surge Protocol - Weather
 *
 * The same for everyone, and changes every quarter of an hour. It follows from
 * the time alone, so nothing stores it and the forecast is always right. A
 * delivery keeps the weather it started in.
 */

import { seeded } from './random';

export const WEATHER_CODES = ['CLEAR', 'OVERCAST', 'RAIN', 'HEAVY_RAIN', 'STORM', 'ACID_RAIN', 'SMOG', 'FOG'] as const;
export type WeatherCode = (typeof WEATHER_CODES)[number];

export interface Weather {
  name: string;
  mood: string;
  /** How often it comes, against the others */
  weight: number;
  /** Extra pay for deliveries: 0.1 is 10% */
  pay: number;
  /** Added to the difficulty of skill checks in missions. Below zero is easier. */
  checks: Record<string, number>;
  /** Extra damage to the cargo when a check goes wrong */
  cargoDamage: number;
  /** Added to the risk of drone errands, in percent */
  droneRisk: number;
}

export const WEATHER: Record<WeatherCode, Weather> = {
  CLEAR: {
    name: 'Clear skies', mood: 'The neon cuts clean through the night air.',
    weight: 28, pay: 0, checks: {}, cargoDamage: 0, droneRisk: 0,
  },
  OVERCAST: {
    name: 'Overcast', mood: 'Grey clouds swallow the corporate spires.',
    weight: 20, pay: 0, checks: {}, cargoDamage: 0, droneRisk: 0,
  },
  RAIN: {
    name: 'Rain', mood: 'Rain streaks down your visor. The streets shine like oil.',
    weight: 16, pay: 0.05, checks: { DRIVING: 1 }, cargoDamage: 0, droneRisk: 5,
  },
  HEAVY_RAIN: {
    name: 'Heavy rain', mood: "Smart couriers stay in. You're not smart.",
    weight: 9, pay: 0.1, checks: { DRIVING: 1, OBSERVATION: 1, STEALTH: -1 }, cargoDamage: 0, droneRisk: 10,
  },
  STORM: {
    name: 'Storm', mood: "Thunder drowns out the Algorithm's whisper.",
    weight: 5, pay: 0.2, checks: { DRIVING: 2, OBSERVATION: 1, STEALTH: -1 }, cargoDamage: 0, droneRisk: 25,
  },
  ACID_RAIN: {
    name: 'Acid rain', mood: 'The rain burns. Cheap chrome pits and scars.',
    weight: 6, pay: 0.15, checks: { DRIVING: 1 }, cargoDamage: 5, droneRisk: 15,
  },
  SMOG: {
    name: 'Smog', mood: 'The air tastes like copper and regret.',
    weight: 8, pay: 0.05, checks: { OBSERVATION: 1, STEALTH: -1 }, cargoDamage: 0, droneRisk: 5,
  },
  FOG: {
    name: 'Fog', mood: 'Shapes emerge and vanish. One of them is your exit.',
    weight: 8, pay: 0.1, checks: { DRIVING: 1, OBSERVATION: 1, STEALTH: -2 }, cargoDamage: 0, droneRisk: 10,
  },
};

/** Weather a courier can boast about. */
export const FOUL_WEATHER: WeatherCode[] = ['STORM', 'ACID_RAIN'];

export const SPELL_MS = 15 * 60_000;
const TOTAL_WEIGHT = WEATHER_CODES.reduce((sum, code) => sum + WEATHER[code].weight, 0);

export function weatherAt(time: number): WeatherCode {
  let left = seeded(`weather:${Math.floor(time / SPELL_MS)}`)() * TOTAL_WEIGHT;
  return WEATHER_CODES.find((code) => (left -= WEATHER[code].weight) < 0) ?? 'CLEAR';
}

export const weatherNow = (): WeatherCode => weatherAt(Date.now());

export const isWeather = (code: unknown): code is WeatherCode =>
  typeof code === 'string' && Object.hasOwn(WEATHER, code);

/** The next changes: spells of the same weather in a row count as one. */
export function forecast(time: number, spells = 4): Array<{ code: WeatherCode; from: number }> {
  const next: Array<{ code: WeatherCode; from: number }> = [];
  let last = weatherAt(time);
  for (let from = (Math.floor(time / SPELL_MS) + 1) * SPELL_MS; next.length < spells; from += SPELL_MS) {
    const code = weatherAt(from);
    if (code !== last) next.push({ code, from });
    last = code;
  }
  return next;
}

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);

/** What the weather does, in words. */
export function weatherEffects({ pay, checks, cargoDamage, droneRisk }: Weather): string[] {
  const skill = (code: string) => code.charAt(0) + code.slice(1).toLowerCase();
  return [
    ...(pay ? [`${Math.round(pay * 100)}% extra pay`] : []),
    ...Object.entries(checks).map(([code, change]) => `${skill(code)} checks ${signed(change)} difficulty`),
    ...(cargoDamage ? [`Failed checks cost ${cargoDamage}% more cargo`] : []),
    ...(droneRisk ? [`Drone errands ${signed(droneRisk)}% risk`] : []),
  ];
}

/** The weather and forecast for the client. */
export function describeWeather(code: WeatherCode, time = Date.now()) {
  const changes = forecast(time);
  return {
    code,
    name: WEATHER[code].name,
    mood: WEATHER[code].mood,
    pay: WEATHER[code].pay,
    effects: weatherEffects(WEATHER[code]),
    until: new Date(changes[0]!.from).toISOString(),
    forecast: changes.map((c) => ({
      code: c.code, name: WEATHER[c.code].name, pay: WEATHER[c.code].pay, from: new Date(c.from).toISOString(),
    })),
  };
}
