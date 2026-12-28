import { describe, expect, it, vi } from 'vitest';
import { JOBS_PER_DAY, jobsFor } from '../../src/game/jobs';
import { WorldClock } from '../../src/realtime/world';
import { SqliteD1 } from '../helpers/sqlite-d1';

const { forecast, SPELL_MS, WEATHER, WEATHER_CODES, weatherAt, weatherEffects } =
  await vi.importActual<typeof import('../../src/game/weather')>('../../src/game/weather');

const START = Date.UTC(2027, 0, 1);

describe('weather', () => {
  it('stays for a quarter of an hour and is the same for everyone', () => {
    for (let i = 0; i < 50; i++) {
      const start = START + i * SPELL_MS;
      expect(weatherAt(start)).toBe(weatherAt(start + SPELL_MS - 1));
    }
  });

  it('comes about as often as its weight says', () => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < 20_000; i++) {
      const code = weatherAt(START + i * SPELL_MS);
      counts[code] = (counts[code] ?? 0) + 1;
    }
    for (const code of WEATHER_CODES) expect(counts[code]! / 200, code).toBeCloseTo(WEATHER[code].weight, -0.5);
  });

  it('has a forecast that comes true, without repeats', () => {
    let last = weatherAt(START);
    const changes = forecast(START, 10);
    expect(changes).toHaveLength(10);
    for (const { code, from } of changes) {
      expect(weatherAt(from)).toBe(code);
      expect(weatherAt(from - 1)).toBe(last);
      expect(code).not.toBe(last);
      last = code;
    }
  });

  it('explains itself', () => {
    expect(weatherEffects(WEATHER.CLEAR)).toEqual([]);
    expect(weatherEffects(WEATHER.FOG)).toEqual([
      '10% extra pay', 'Driving checks +1 difficulty', 'Observation checks +1 difficulty', 'Stealth checks −2 difficulty',
      'Drone errands +10% risk',
    ]);
  });
});

describe('daily jobs', () => {
  const db = new SqliteD1();
  const ids = (table: string, column = 'id') =>
    new Set((db.raw.prepare(`SELECT ${column} AS v FROM ${table}`).all() as Array<{ v: string }>).map((r) => r.v));

  it('can be done on every day and tier', () => {
    const factions = ids('factions');
    const items = ids('item_definitions');
    const encounters = ids('combat_encounters');
    const skills = ids('skill_definitions', 'code');
    const cargo = ids('enum_cargo_type', 'value');
    const types = ids('enum_mission_type', 'value');
    for (let d = 0; d < 200; d++) {
      const day = new Date(START + d * 86_400_000).toISOString().slice(0, 10);
      for (let tier = 1; tier <= 10; tier++) {
        const jobs = jobsFor(day, tier);
        expect(jobs).toEqual(jobsFor(day, tier));
        expect(new Set(jobs.map((j) => j.id)).size).toBe(JOBS_PER_DAY);
        expect(new Set(jobs.map((j) => j.about)).size).toBe(JOBS_PER_DAY);
        expect(jobs.filter((j) => j.extra)).toHaveLength(1);
        for (const job of jobs) {
          expect(job.name).not.toContain('{');
          expect(factions).toContain(job.faction);
          expect(cargo).toContain(job.cargo);
          expect(types).toContain(job.type);
          if (job.extra) expect(items).toContain(job.extra);
          expect(job.minutes).toBeGreaterThanOrEqual(25);
          expect(job.difficulty).toBeLessThanOrEqual(10);
          const checks = job.steps.filter((s) => s.type === 'SKILL_CHECK').map((s) => String(s.conditions.skill));
          expect(checks).toHaveLength(tier >= 3 ? 2 : 1);
          expect(new Set(checks).size).toBe(checks.length); // a step is found by its skill
          for (const skill of checks) expect(skills).toContain(skill);
          for (const s of job.steps) if (s.type === 'COMBAT') expect(encounters).toContain(s.conditions.encounter);
        }
      }
    }
  });

  it('pay more at a higher tier', () => {
    const average = (tier: number) => {
      const jobs = Array.from({ length: 300 }, (_, d) => jobsFor(`2027-day-${d}`, tier)).flat();
      return jobs.reduce((sum, j) => sum + j.pay, 0) / jobs.length;
    };
    for (let tier = 2; tier <= 10; tier++) expect(average(tier)).toBeGreaterThan(average(tier - 1) * 1.05);
  });
});

describe('the world clock', () => {
  function clock(sockets: Array<{ send: (text: string) => void }>) {
    const stored = new Map<string, unknown>();
    const storage = {
      get: async (key: string) => stored.get(key),
      put: async (key: string, value: unknown) => void stored.set(key, value),
      getAlarm: async () => null,
      setAlarm: vi.fn(async () => {}),
    };
    // A new object, like after the runtime put it to sleep
    const wake = () => new WorldClock({ storage, getWebSockets: () => sockets } as never, {});
    return { wake, storage };
  }

  it('still tells players the time after it slept', async () => {
    const send = vi.fn();
    const { wake, storage } = clock([{ send }]);
    await wake().alarm();
    await wake().alarm();
    expect(send).toHaveBeenCalledTimes(2);
    expect(JSON.parse(send.mock.calls[1]![0])).toMatchObject({ type: 'TIME_UPDATE', payload: { weather: 'CLEAR', weatherName: 'Clear skies' } });
    expect(storage.setAlarm).toHaveBeenCalledTimes(2);
  });

  it('stops ticking when nobody is watching', async () => {
    const { wake, storage } = clock([]);
    await wake().alarm();
    expect(storage.setAlarm).not.toHaveBeenCalled();
  });
});
