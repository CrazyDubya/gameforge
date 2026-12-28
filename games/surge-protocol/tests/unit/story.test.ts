/**
 * The writing: every conversation can be followed to an end, and everything in
 * it can be reached.
 */

import { describe, expect, it } from 'vitest';
import {
  hasNews, holds, isKnown, nextScene, openOptions, PEOPLE, stageOf, STORIES, storyStatus, Turn,
  type Person, type PersonCode, type State, type StoryCode,
} from '../../src/game/story';

const people = Object.values(PEOPLE);

const newState = (over: Partial<State> = {}): State => ({
  tier: 1, humanity: 100, maxHumanity: 100, credits: 0, deliveries: 0, perfect: 0,
  flags: new Set(), today: new Set(), stories: {}, standing: { CHEN: 0, JIN: 0, TANAKA: 0 }, ...over,
});

const conditions = (p: Person) => [
  ...p.scenes.map((s) => s.when), p.known?.if,
  ...Object.values(p.nodes).flatMap((n) => [
    ...(n.options ?? []).map((o) => o.if), ...(typeof n.text === 'object' ? n.text.map((t) => t.if) : []),
  ]),
].filter((c) => c !== undefined);
const effects = (p: Person) => Object.values(p.nodes).flatMap((n) => [n, ...(n.options ?? [])]);

/** Small repeatable generator, so a failure can be run again. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
}

describe.each(people)('$name', (person) => {
  it('has a node for every link', () => {
    const links = [
      ...person.scenes.map((s) => s.start),
      ...Object.values(person.nodes).flatMap((n) => [
        n.next, ...(n.options ?? []).flatMap((o) => [o.next, o.check?.fail]),
      ]),
    ].filter((l) => l !== undefined);
    expect(links.filter((l) => !person.nodes[l])).toEqual([]);
    expect(Object.keys(person.nodes).filter((id) => !links.includes(id)), 'nodes nothing leads to').toEqual([]);
  });

  it('never both leads on and asks', () => {
    for (const [id, node] of Object.entries(person.nodes)) expect(!!(node.next && node.options), id).toBe(false);
  });

  it('only asks for flags that something sets', () => {
    const set = new Set([
      ...people.flatMap(effects).flatMap((e) => e.flags ?? []),
      'CORPO_LOAN', // Borrowing from a corporation
      ...person.scenes.filter((s) => s.once).map((s) => `seen:${person.code}.${s.id}`),
    ]);
    const asked = conditions(person).flatMap((c) => [...(c.flags ?? []), ...(c.notFlags ?? [])]);
    expect(asked.filter((flag) => !set.has(flag))).toEqual([]);
  });

  it('always has something to say', () => {
    expect(person.scenes.some((s) => !s.when && !s.once)).toBe(true);
    expect(person.stages[0]!.from).toBe(-100);
  });
});

it('starts and finishes every story', () => {
  const all = people.flatMap(effects);
  const steps = Object.values(STORIES).flatMap((s) => s.steps).flatMap((s) => ('flag' in s ? [s.flag] : []));
  for (const code of Object.keys(STORIES)) {
    expect(all.some((e) => e.start === code), `${code} starts`).toBe(true);
    // The person whose story it is ends it, so the reward is standing with them
    expect(effects(PEOPLE[STORIES[code as StoryCode].person]).some((e) => e.finish === code), `${code} ends`).toBe(true);
  }
  for (const flag of steps) expect(all.some((e) => e.flags?.includes(flag)), flag).toBe(true);
});

it('plays through whole careers without getting stuck, and reaches every node', () => {
  const visited = new Set<string>();
  const finished = new Set<string>();
  const failed = new Set<string>();

  for (let seed = 1; seed <= 400; seed++) {
    const random = seeded(seed * 7919);
    const state = newState({ humanity: seed % 3 === 0 ? 60 : seed % 3 === 1 ? 20 : 100 });
    for (let day = 0; day < 60; day++) {
      state.today = new Set();
      state.tier = Math.min(10, 1 + Math.floor(day / 5));
      state.credits = seed % 2 ? 100_000 : 0;
      if (day === 30 && seed % 4 < 2) state.flags.add('CORPO_LOAN');
      state.deliveries += 1;
      state.perfect += seed % 5 ? 1 : 0;
      if (seed % 3 === 0) state.humanity = Math.max(0, state.humanity - (seed % 7));
      for (const person of people) {
        if (!isKnown(person, state)) continue;
        const wasNews = hasNews(person, state);
        const scene = nextScene(person, state);
        const turn = new Turn(person, state, random);
        const track = person.nodes;
        person.nodes = new Proxy(track, {
          get: (nodes, id: string) => (visited.add(`${person.code}.${id}`), nodes[id]),
        });
        turn.begin(true);
        expect(turn.lines.length, `${person.code}.${scene.id}`).toBeGreaterThan(0);
        for (let i = 0; turn.node && i < 25; i++) {
          const options = openOptions(person, turn.node, state).filter((o) => (o.option.cost?.credits ?? 0) <= state.credits);
          expect(options.length, `${person.code}.${turn.node} (seed ${seed}, day ${day})`).toBeGreaterThan(0);
          turn.say(turn.node, options[Math.floor(random() * options.length)]!.index, random() < 0.5);
        }
        person.nodes = track;
        if (wasNews && !turn.node) expect(nextScene(person, state).id, 'news is told once').not.toBe(scene.id);
        expect(Math.abs(state.standing[person.code])).toBeLessThanOrEqual(100);
      }
    }
    for (const code of Object.keys(STORIES) as StoryCode[]) {
      if (storyStatus(code, state) === 'done') finished.add(code);
      if (storyStatus(code, state) === 'failed') failed.add(code);
    }
  }
  const all = people.flatMap((p) => Object.keys(p.nodes).map((id) => `${p.code}.${id}`));
  expect(all.filter((id) => !visited.has(id))).toEqual([]);
  expect([...finished].sort()).toEqual(Object.keys(STORIES).sort());
  expect([...failed]).toEqual(['JIN_DEBT']);
});

describe('rules', () => {
  it('names the stage and where the next one starts', () => {
    expect(stageOf(PEOPLE.CHEN, 0)).toEqual({ name: 'Stranger', next: 21 });
    expect(stageOf(PEOPLE.CHEN, -5)).toEqual({ name: 'Disappointed', next: 0 });
    expect(stageOf(PEOPLE.CHEN, 100)).toEqual({ name: 'Like family', next: null });
  });

  it('counts a story from where the courier was when it started', () => {
    const state = newState({ deliveries: 5, stories: { FIRST_RUN: { status: 'ACTIVE', deliveries: 5, perfect: 0 } } });
    expect(storyStatus('FIRST_RUN', state)).toBe('active');
    state.deliveries = 6;
    expect(storyStatus('FIRST_RUN', state)).toBe('ready');
  });

  it('checks every part of a condition', () => {
    const state = newState({ tier: 4, flags: new Set(['A']) });
    const check = (c: Parameters<typeof holds>[0], who: PersonCode = 'CHEN') => holds(c, who, state);
    expect(check({ minTier: 4, flags: ['A'], notFlags: ['B'], story: { FIRST_RUN: 'none' } })).toBe(true);
    expect(check({ minTier: 5 })).toBe(false);
    expect(check({ notFlags: ['A'] })).toBe(false);
    expect(check({ minStanding: 1 })).toBe(false);
    expect(check({ story: { FIRST_RUN: 'done' } })).toBe(false);
  });
});
