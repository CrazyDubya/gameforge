/**
 * Story Service - API layer for people, conversations and stories
 *
 * - GET /api/story
 * - POST /api/story/:person/talk and /say - Return the conversation and the new overview
 */

import { api } from './client';

export interface KnownPerson {
  code: string;
  name: string;
  role: string;
  about: string;
  /** From -100 to 100 */
  standing: number;
  stage: string;
  nextStageAt: number | null;
  perk: { text: string; at: number; active: boolean };
  /** They have something to tell you */
  news: boolean;
  /** A conversation was left open */
  talking: boolean;
}

/** Somebody you still have to meet, and how */
export interface Stranger {
  code: string;
  name: string;
  role: string;
  hint: string;
}

export interface Story {
  code: string;
  name: string;
  person: string;
  summary: string;
  status: 'active' | 'ready' | 'done' | 'failed';
  steps: Array<{ text: string; value: number; target: number }>;
  reward: { xp: number; credits: number };
}

export interface StoryOverview {
  people: Array<KnownPerson | Stranger>;
  stories: Story[];
}

export interface TalkOption {
  id: number;
  text: string;
  check: { name: string; chance: number } | null;
  cost: number;
  affordable: boolean;
}

export interface Conversation {
  person: string;
  turn: number;
  lines: string[];
  /** Empty when the conversation is over */
  options: TalkOption[];
}

export type StoryEvent =
  | { type: 'STANDING'; person: string; change: number }
  | { type: 'STORY_STARTED'; name: string }
  | { type: 'STORY_DONE' | 'STORY_FAILED'; name: string; xp: number; credits: number }
  | { type: 'HUMANITY'; change: number }
  | { type: 'PAID'; credits: number };

export interface TalkResult {
  conversation: Conversation;
  events: StoryEvent[];
  overview: StoryOverview;
  roll?: { name: string; roll: number; total: number; difficulty: number; success: boolean } | null;
}

export const storyService = {
  get: () => api.get<StoryOverview>('/story'),
  talk: (person: string) => api.post<TalkResult>(`/story/${person}/talk`),
  say: (person: string, turn: number, option: number) =>
    api.post<TalkResult>(`/story/${person}/say`, { turn, option }),
};
