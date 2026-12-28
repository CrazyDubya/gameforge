/**
 * Surge Protocol - How people and their stories are written
 *
 * A person has scenes and nodes. A scene says when a conversation can start and
 * where. A node is something said; it leads to the next node, gives the player
 * options, or ends the conversation. Text in [brackets] is what happens, not
 * what is said.
 */

import type { StoryCode } from './stories';

export type PersonCode = 'CHEN' | 'JIN' | 'TANAKA';

/** Not started, going on, only the last talk left, done, or gone wrong. */
export type StoryStatus = 'none' | 'active' | 'ready' | 'done' | 'failed';

/** All of it must hold. */
export interface Condition {
  minStanding?: number;
  maxStanding?: number;
  minTier?: number;
  maxTier?: number;
  minHumanity?: number;
  maxHumanity?: number;
  flags?: string[];
  notFlags?: string[];
  story?: Partial<Record<StoryCode, StoryStatus>>;
}

export interface Check {
  /** A skill code, or an attribute code for what no skill covers. */
  uses: string;
  difficulty: number;
  /** Where a failed roll leads. */
  fail: string;
}

export interface Effects {
  /** Change of standing. Counts once per courier, however often it is said. */
  standing?: number;
  flags?: string[];
  start?: StoryCode;
  finish?: StoryCode;
  fail?: StoryCode;
  humanity?: number;
}

export interface Option extends Effects {
  text: string;
  if?: Condition;
  check?: Check;
  /** What it costs in credits, and what the ledger says about it. */
  cost?: { credits: number; type: 'MEDICAL' | 'DEBT_PAYMENT'; for: string };
  /** Can be chosen once a day. */
  daily?: boolean;
  /** Ends the conversation when missing. */
  next?: string;
}

export interface Node extends Effects {
  /** One of the lines whose condition holds, picked at random. Nothing is said without it. */
  text?: string | Array<{ text: string; if?: Condition }>;
  next?: string;
  options?: Option[];
}

export interface Scene {
  id: string;
  start: string;
  when?: Condition;
  /** The highest wins. Above 0, the person has something to tell you. */
  priority: number;
  /** Plays once per courier. */
  once?: boolean;
}

export interface Person {
  code: PersonCode;
  name: string;
  role: string;
  about: string;
  /** What must happen before you know them, and how to get there. */
  known?: { if: Condition; hint: string };
  /** What the relationship is called, from this standing up. Lowest first. */
  stages: Array<{ from: number; name: string }>;
  perk: { standing: number; text: string };
  scenes: Scene[];
  nodes: Record<string, Node>;
}
