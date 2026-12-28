/**
 * Surge Protocol - Conversations
 *
 * Pure rules: what someone says next, what the player can answer, and what that
 * changes. src/api/story/conversation.ts loads the state and saves the changes.
 */

import { chen } from './people/chen';
import { jin } from './people/jin';
import { tanaka } from './people/tanaka';
import { STORIES, type Step, type StoryCode } from './stories';
import type { Condition, Effects, Node, Option, Person, PersonCode, Scene, StoryStatus } from './types';

export * from './types';
export { STORIES, type Story, type StoryCode } from './stories';

export const PEOPLE: Record<PersonCode, Person> = { CHEN: chen, JIN: jin, TANAKA: tanaka };

/** Standing for the first talk of the day. */
export const DAILY_STANDING = 2;

/** What Chen's perk adds to the pay of every delivery. */
export const CHEN_PAY_BONUS = 0.05;

/** From this priority on, a scene is news: the player should come and hear it. */
const NEWS_PRIORITY = 10;

export interface StoryState {
  status: 'ACTIVE' | 'DONE' | 'FAILED';
  /** What the courier had delivered when it started. */
  deliveries: number;
  perfect: number;
}

export interface State {
  tier: number;
  humanity: number;
  maxHumanity: number;
  credits: number;
  deliveries: number;
  perfect: number;
  flags: Set<string>;
  /** Daily options chosen today. */
  today: Set<string>;
  stories: Partial<Record<StoryCode, StoryState>>;
  standing: Record<PersonCode, number>;
}

/** What a turn of the conversation changed, to be saved. */
export interface Changes {
  flags: string[];
  today: string[];
  started: StoryCode[];
  ended: Array<{ story: StoryCode; status: 'DONE' | 'FAILED' }>;
  humanity: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** How far a step is, and where it has to get. */
export function stepProgress(step: Step, story: StoryState, state: State): { value: number; target: number } {
  const [value, target] =
    'deliveries' in step ? [state.deliveries - story.deliveries, step.deliveries]
    : 'perfect' in step ? [state.perfect - story.perfect, step.perfect]
    : 'humanity' in step ? [state.humanity, step.humanity]
    : [state.flags.has(step.flag) ? 1 : 0, 1];
  // A story that is done stays done, even if the number falls later
  return { value: story.status === 'DONE' ? target : clamp(value, 0, target), target };
}

export function storyStatus(code: StoryCode, state: State): StoryStatus {
  const story = state.stories[code];
  if (!story) return 'none';
  if (story.status !== 'ACTIVE') return story.status === 'DONE' ? 'done' : 'failed';
  const ready = STORIES[code].steps.every((step) => {
    const { value, target } = stepProgress(step, story, state);
    return value >= target;
  });
  return ready ? 'ready' : 'active';
}

export function holds(condition: Condition | undefined, person: PersonCode, state: State): boolean {
  if (!condition) return true;
  const c = condition;
  const standing = state.standing[person];
  return (
    standing >= (c.minStanding ?? -Infinity) && standing <= (c.maxStanding ?? Infinity) &&
    state.tier >= (c.minTier ?? -Infinity) && state.tier <= (c.maxTier ?? Infinity) &&
    state.humanity >= (c.minHumanity ?? -Infinity) && state.humanity <= (c.maxHumanity ?? Infinity) &&
    (c.flags ?? []).every((flag) => state.flags.has(flag)) &&
    !(c.notFlags ?? []).some((flag) => state.flags.has(flag)) &&
    Object.entries(c.story ?? {}).every(([code, status]) => storyStatus(code as StoryCode, state) === status)
  );
}

export const isKnown = (person: Person, state: State) => holds(person.known?.if, person.code, state);

const seen = (person: Person, scene: Scene) => `seen:${person.code}.${scene.id}`;

/** The scene that plays if the player talks to them now. */
export function nextScene(person: Person, state: State): Scene {
  const open = person.scenes.filter(
    (s) => holds(s.when, person.code, state) && !(s.once && state.flags.has(seen(person, s)))
  );
  return open.reduce((best, s) => (s.priority > best.priority ? s : best));
}

export const hasNews = (person: Person, state: State) =>
  isKnown(person, state) && nextScene(person, state).priority >= NEWS_PRIORITY;

/** The stage of the relationship, and the standing where the next one starts. */
export function stageOf(person: Person, standing: number): { name: string; next: number | null } {
  const reached = person.stages.filter((stage) => standing >= stage.from).length;
  return { name: person.stages[Math.max(reached - 1, 0)]!.name, next: person.stages[reached]?.from ?? null };
}

const optionKey = (person: Person, node: string, index: number) => `${person.code}.${node}.${index}`;

/** What the player can answer at a node. An option keeps its number when others are hidden. */
export function openOptions(person: Person, nodeId: string, state: State): Array<{ index: number; option: Option }> {
  return (person.nodes[nodeId]?.options ?? [])
    .map((option, index) => ({ index, option }))
    .filter(
      ({ index, option }) =>
        holds(option.if, person.code, state) &&
        !(option.daily && state.today.has(optionKey(person, nodeId, index)))
    );
}

/** One turn: collects lines and changes, and keeps the state up to date so later lines see them. */
export class Turn {
  readonly lines: string[] = [];
  readonly changes: Changes = { flags: [], today: [], started: [], ended: [], humanity: 0 };
  /** Where the conversation stands, or null when it is over. */
  node: string | null = null;

  constructor(
    private person: Person,
    readonly state: State,
    private random: () => number = Math.random
  ) {}

  /** Start talking. `newDay` when they have not talked today. */
  begin(newDay: boolean): void {
    const scene = nextScene(this.person, this.state);
    if (scene.once) this.flag(seen(this.person, scene));
    // Someone who is angry with you does not warm up by being talked at
    if (newDay && this.state.standing[this.person.code] >= 0) this.addStanding(DAILY_STANDING);
    this.go(scene.start);
  }

  /** Say something. `passed` is the result of its check, if it has one. */
  say(nodeId: string, index: number, passed: boolean): void {
    const option = this.person.nodes[nodeId]!.options![index]!;
    const key = optionKey(this.person, nodeId, index);
    if (option.daily) {
      this.state.today.add(key);
      this.changes.today.push(key);
    }
    this.apply(option, key);
    this.go(option.check && !passed ? option.check.fail : option.next);
  }

  private go(next: string | undefined): void {
    this.node = null;
    while (next) {
      const id: string = next;
      const node: Node | undefined = this.person.nodes[id];
      if (!node) throw new Error(`${this.person.code} has no node ${id}`);
      const line = this.pick(node.text);
      if (line) this.lines.push(line);
      this.apply(node, `${this.person.code}.${id}`);
      if (node.options) {
        this.node = id;
        return;
      }
      next = node.next;
    }
  }

  private pick(text: Node['text']): string | undefined {
    if (typeof text !== 'object') return text;
    const fitting = text.filter((t) => holds(t.if, this.person.code, this.state));
    return fitting[Math.floor(this.random() * fitting.length)]?.text;
  }

  private apply(effects: Effects, key: string): void {
    const { standing, flags = [], start, finish, fail, humanity = 0 } = effects;
    if (standing && !this.state.flags.has(`said:${key}`)) {
      this.flag(`said:${key}`);
      this.addStanding(standing);
    }
    flags.forEach((flag) => this.flag(flag));
    if (start && !this.state.stories[start]) {
      this.state.stories[start] = {
        status: 'ACTIVE', deliveries: this.state.deliveries, perfect: this.state.perfect,
      };
      this.changes.started.push(start);
    }
    if (finish) this.end(finish, 'DONE');
    if (fail) this.end(fail, 'FAILED');
    const human = clamp(this.state.humanity + humanity, 0, this.state.maxHumanity) - this.state.humanity;
    this.state.humanity += human;
    this.changes.humanity += human;
  }

  private end(code: StoryCode, status: 'DONE' | 'FAILED'): void {
    const story = this.state.stories[code];
    if (story?.status !== 'ACTIVE') return;
    story.status = status;
    this.changes.ended.push({ story: code, status });
    if (status === 'DONE') this.addStanding(STORIES[code].reward.standing);
  }

  private addStanding(amount: number): void {
    const code = this.person.code;
    this.state.standing[code] = clamp(this.state.standing[code] + amount, -100, 100);
  }

  private flag(flag: string): void {
    if (this.state.flags.has(flag)) return;
    this.state.flags.add(flag);
    this.changes.flags.push(flag);
  }
}
