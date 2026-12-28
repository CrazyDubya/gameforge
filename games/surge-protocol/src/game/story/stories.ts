/**
 * Surge Protocol - Stories
 *
 * A story starts and ends in a conversation. In between it has steps, which are
 * read from what the courier really did, so nothing has to report progress.
 */

import type { PersonCode } from './types';

export type StoryCode =
  | 'FIRST_RUN' | 'FRESH_MEAT' | 'MEMORY_RUN' | 'JIN_DEBT' | 'JIN_RECOVERY' | 'CLEAN_SUPPLY' | 'HUMANITY_RECOVERY';

export type Step = { text: string } & (
  /** Deliveries made since the story started, all of them or only the perfect ones. */
  | { deliveries: number }
  | { perfect: number }
  | { flag: string }
  | { humanity: number }
);

export interface Story {
  name: string;
  person: PersonCode;
  summary: string;
  steps: Step[];
  /** The step that ends it: always a talk with the person. */
  last: string;
  reward: { xp: number; credits: number; standing: number };
}

export const STORIES: Record<StoryCode, Story> = {
  FIRST_RUN: {
    name: 'First Run',
    person: 'CHEN',
    summary: 'Dispatcher Chen gives new couriers a week. Make it through one delivery.',
    steps: [{ text: 'Make a delivery', deliveries: 1 }],
    last: 'Go back to Chen',
    reward: { xp: 30, credits: 75, standing: 8 },
  },
  FRESH_MEAT: {
    name: 'Fresh Meat',
    person: 'CHEN',
    summary: 'Another courier wants your route. There is only one way to settle that.',
    steps: [{ text: 'Race Jin to the Night Market', flag: 'RACED_JIN' }],
    last: 'Tell Chen how it went',
    reward: { xp: 50, credits: 120, standing: 8 },
  },
  CLEAN_SUPPLY: {
    name: 'Clean Supply',
    person: 'TANAKA',
    summary: "Half of what reaches Tanaka's clinic arrives broken. She wants to know which couriers can carry glass.",
    steps: [{ text: 'Make perfect deliveries', perfect: 2 }],
    last: 'Tell Dr. Tanaka',
    reward: { xp: 60, credits: 150, standing: 12 },
  },
  JIN_DEBT: {
    name: 'What Jin Owes',
    person: 'JIN',
    summary: "Nakamura has called in Jin's loan. The security is their own legs.",
    steps: [
      { text: 'Agree on a plan with Jin', flag: 'JIN_DEBT_PLAN' },
      { text: 'Make deliveries while Jin buys time', deliveries: 3 },
    ],
    last: 'Go through with it',
    reward: { xp: 200, credits: 0, standing: 15 },
  },
  JIN_RECOVERY: {
    name: 'Back on Their Feet',
    person: 'JIN',
    summary: 'No chrome, no tier, no work. Jin rides along with you until they can run again.',
    steps: [{ text: 'Make deliveries with Jin', deliveries: 5 }],
    last: 'Talk to Jin',
    reward: { xp: 150, credits: 0, standing: 20 },
  },
  MEMORY_RUN: {
    name: 'Memory Run',
    person: 'CHEN',
    summary: 'Synth-orchids for a garden that is on no map. No pay, no rating.',
    steps: [{ text: 'Make deliveries near the Interstitial to learn the way', deliveries: 2 }],
    last: 'Get the last directions from Chen, and go',
    reward: { xp: 200, credits: 0, standing: 15 },
  },
  HUMANITY_RECOVERY: {
    name: 'Still You',
    person: 'TANAKA',
    summary: 'Dr. Tanaka has seen where this goes. She wants you to come back from it.',
    steps: [{ text: 'Get your humanity back up', humanity: 60 }],
    last: 'See Dr. Tanaka',
    reward: { xp: 150, credits: 0, standing: 15 },
  },
};
