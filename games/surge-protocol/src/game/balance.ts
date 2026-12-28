/**
 * Surge Protocol - What the numbers should do
 *
 * The daily jobs worked out with odds instead of dice, for a courier who spreads
 * their points and takes every job. /api/balance puts this next to what players
 * really do, and scripts/balance.ts prints it.
 */

import { CARGO_DAMAGE_PER_FAILURE, EARLY_BONUS, jobsFor, type JobStep } from './jobs';
import { skillCheckOdds } from './mechanics/skillCheck';
import { skillCap, TIER_XP } from './progression';
import { WEATHER, WEATHER_CODES, type Weather } from './weather';

/** Skill and attribute points each tier gives (tier_definitions). */
export interface TierPoints {
  tier: number;
  skill: number;
  attribute: number;
}

/** The skills jobs ask for, with the attribute behind each. */
const JOB_SKILLS = { DRIVING: 'VEL', OBSERVATION: 'PRC', STREETWISE: 'PRE', STEALTH: 'AGI', HACKING: 'INT' } as const;
export type JobSkill = keyof typeof JOB_SKILLS;
const SKILL_CODES = Object.keys(JOB_SKILLS) as JobSkill[];

/** The Runner preset, which is the first one offered. */
const START = { PWR: 4, END: 6, AGI: 7, VEL: 8, INT: 4, PRC: 6, PRE: 5 };
export type Attributes = typeof START;

export interface Courier {
  tier: number;
  skills: Record<JobSkill, number>;
  attributes: Attributes;
}

/** Points go one at a time to whatever is lowest among the job skills and what is behind them. */
export function typicalCourier(tier: number, points: TierPoints[]): Courier {
  const earned = points.filter((p) => p.tier <= tier);
  const skills = Object.fromEntries(SKILL_CODES.map((s) => [s, 0])) as Courier['skills'];
  const attributes = { ...START };
  // Every courier starts with one level of Driving
  const skillPoints = 1 + earned.reduce((sum, p) => sum + p.skill, 0);
  for (let i = 0; i < skillPoints; i++) {
    const next = SKILL_CODES.reduce((a, b) => (skills[b] < skills[a] ? b : a));
    if (skills[next] < skillCap(tier, 10)) skills[next]++;
  }
  const attributePoints = earned.reduce((sum, p) => sum + p.attribute, 0);
  for (let i = 0; i < attributePoints; i++) {
    const next = SKILL_CODES.map((s) => JOB_SKILLS[s]).reduce((a, b) => (attributes[b] < attributes[a] ? b : a));
    attributes[next]++;
  }
  return { tier, skills, attributes };
}

/** What the courier adds to 2d6, as in getSkillCheckData. */
export const checkBonus = (courier: Courier, skill: JobSkill) =>
  courier.skills[skill] + Math.floor((courier.attributes[JOB_SKILLS[skill]] - 10) / 2);

/** Averages over every weather, by how often it comes. */
function inAnyWeather<T extends string>(result: (weather: Weather) => Record<T, number>): Record<T, number> {
  const total = WEATHER_CODES.reduce((sum, code) => sum + WEATHER[code].weight, 0);
  const sums: Record<string, number> = {};
  for (const code of WEATHER_CODES) {
    for (const [key, value] of Object.entries<number>(result(WEATHER[code]))) {
      sums[key] = (sums[key] ?? 0) + (value * WEATHER[code].weight) / total;
    }
  }
  return sums as Record<T, number>;
}

/**
 * One job. A failed check can be tried again and costs cargo each time, so every
 * job arrives in the end: what differs is how battered it is and what it pays.
 * `penalty` is the pay lost per percent of damage. Fights are left out.
 */
export function expectJob(courier: Courier, job: { pay: number; steps: Array<Pick<JobStep, 'type' | 'conditions'>> }, penalty = 1) {
  const checks = job.steps.filter((s) => s.type === 'SKILL_CHECK').map((s) => s.conditions as { skill: JobSkill; difficulty: number });
  return inAnyWeather((weather) => {
    const passes = checks.map(
      ({ skill, difficulty }) => skillCheckOdds(checkBonus(courier, skill), difficulty + (weather.checks[skill] ?? 0)) / 100
    );
    const lost = CARGO_DAMAGE_PER_FAILURE + weather.cargoDamage;
    // Chance of n failures over all checks. More than `enough` changes nothing: the cargo is gone.
    const enough = Math.ceil(100 / lost);
    let failures = [1, ...Array<number>(enough).fill(0)];
    for (const pass of passes) {
      const next = Array<number>(enough + 1).fill(0);
      failures.forEach((chance, had) => {
        let left = chance;
        for (let n = had; n < enough; n++) {
          next[n]! += left * pass;
          left *= 1 - pass;
        }
        next[enough]! += left;
      });
      failures = next;
    }
    const cargo = (n: number) => Math.max(0, 100 - n * lost);
    const average = (value: (n: number) => number) => failures.reduce((sum, chance, n) => sum + chance * value(n), 0);
    return {
      pass: passes.length ? passes.reduce((sum, p) => sum + p, 0) / passes.length : 1,
      perfect: failures[0]!,
      cargo: average(cargo),
      pay: average((n) => job.pay * EARLY_BONUS * (1 + weather.pay) * (1 - Math.min(0.5, ((100 - cargo(n)) * penalty) / 100))),
    };
  });
}

export interface TierExpectation {
  tier: number;
  /** Average chance to pass a check, 0 to 1 */
  pass: number;
  /** Share of jobs without a scratch */
  perfect: number;
  /** Average state of the cargo on arrival, in percent */
  cargo: number;
  payPerJob: number;
  xpPerJob: number;
  /** Jobs to the next tier, or null at the last */
  jobsToNext: number | null;
}

/** Averages over the jobs of `days` days from a fixed date, so it always says the same. */
export function expectTier(tier: number, points: TierPoints[], days = 40): TierExpectation {
  const courier = typicalCourier(tier, points);
  const jobs = Array.from({ length: days }, (_, i) => new Date(Date.UTC(2030, 0, 1 + i)).toISOString().slice(0, 10))
    .flatMap((day) => jobsFor(day, tier));
  const results = jobs.map((job) => expectJob(courier, job));
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const xpPerJob = mean(jobs.map((j) => j.xp));
  const next = TIER_XP[tier];
  return {
    tier,
    pass: mean(results.map((r) => r.pass)),
    perfect: mean(results.map((r) => r.perfect)),
    cargo: mean(results.map((r) => r.cargo)),
    payPerJob: Math.round(mean(results.map((r) => r.pay))),
    xpPerJob: Math.round(xpPerJob),
    jobsToNext: next === undefined ? null : Math.ceil((next - TIER_XP[tier - 1]!) / xpPerJob),
  };
}
