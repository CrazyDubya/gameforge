/**
 * Surge Protocol - Drones
 *
 * A drone does one of two things: it runs an errand by itself and is away for
 * hours, or it follows the courier and helps on the job. Both wear it down.
 */

export interface DroneModel {
  name: string;
  about: string;
  /** What it does while it follows you */
  help: string;
  price: number;
  minTier: number;
  /** Added to skill checks in missions */
  skills?: Record<string, number>;
  /** Cargo suffers half when a check goes wrong */
  cushionsCargo?: boolean;
  /** Added to your armor in fights */
  armor?: number;
  /** Errands wear it half as much */
  sturdy?: boolean;
}

export const DRONES = {
  MAGPIE: {
    name: 'Magpie',
    about: 'A camera with rotors and opinions. It sees the roadblock before you do.',
    help: '+1 on Driving and Observation checks in missions',
    price: 600, minTier: 1, skills: { DRIVING: 1, OBSERVATION: 1 },
  },
  PELICAN: {
    name: 'Pelican',
    about: 'Lifts six kilos and never asks what is in the box. The Union has asked couriers not to buy these.',
    help: 'Cargo takes half the damage when a mission check goes wrong',
    price: 900, minTier: 2, cushionsCargo: true,
  },
  MOTH: {
    name: 'Moth',
    about: 'Small, dark and drawn to signals. Technically a listening device.',
    help: '+1 on Hacking and Stealth checks in missions',
    price: 1200, minTier: 3, skills: { HACKING: 1, STEALTH: 1 },
  },
  HORNET: {
    name: 'Hornet',
    about: 'Ex-security. It still announces that you are trespassing. Built to be shot at: errands wear it half as much.',
    help: '+1 armor in fights',
    price: 1800, minTier: 3, armor: 1, sturdy: true,
  },
} satisfies Record<string, DroneModel>;

export type ModelCode = keyof typeof DRONES;
export const findModel = (code: string): DroneModel | undefined =>
  Object.hasOwn(DRONES, code) ? (DRONES as Record<string, DroneModel>)[code] : undefined;

export interface Errand {
  name: string;
  about: string;
  models: ModelCode[];
  hours: number;
  credits: number;
  xp: number;
  /** Faction id to change */
  standing: Record<string, number>;
  /** Chance of trouble in percent, before the courier's Hacking and the weather */
  risk: number;
}

/** Can be flown any number of times. All others are there once a day. */
export const ALWAYS_OPEN = 'STREET';

export const ERRANDS: Record<string, Errand> = {
  STREET: {
    name: 'Street photos',
    about: 'Traffic, roofs, who parks where. Somebody always buys it.',
    models: ['MAGPIE', 'PELICAN', 'MOTH', 'HORNET'], hours: 1, credits: 25, xp: 0, standing: {}, risk: 10,
  },
  CORNER: {
    name: 'Watch a corner',
    about: 'The Circuit wants to know who comes and goes. Do not ask which corner.',
    models: ['MAGPIE'], hours: 3, credits: 80, xp: 5, standing: { 'fact-circuit': 1 }, risk: 25,
  },
  PICKET: {
    name: 'Eyes on the picket line',
    about: 'The strikers want warning when the vans come. They pay in noodles, mostly.',
    models: ['MAGPIE', 'HORNET'], hours: 2, credits: 35, xp: 5, standing: { 'fact-union': 1 }, risk: 20,
  },
  PHARMACY: {
    name: 'Pharmacy run',
    about: 'Small boxes for people who cannot come down eleven floors.',
    models: ['PELICAN'], hours: 3, credits: 70, xp: 5, standing: { 'fact-trauma': 1 }, risk: 10,
  },
  OVERFLOW: {
    name: 'Omnideliver overflow',
    about: 'Parcels a courier would have carried. Good money, and the Union counts every one.',
    models: ['PELICAN'], hours: 4, credits: 130, xp: 0, standing: { 'fact-omni': 1, 'fact-union': -3 }, risk: 15,
  },
  STATIC: {
    name: 'Listen to the static',
    about: 'The Saints say there is a voice in it. The Moth does not mind either way.',
    models: ['MOTH'], hours: 4, credits: 75, xp: 15, standing: { 'fact-saints': 1 }, risk: 20,
  },
  NIGHT_WATCH: {
    name: 'Night watch at the clinic',
    about: 'Someone keeps breaking into the medicine room. Circle the building until morning.',
    models: ['HORNET'], hours: 8, credits: 160, xp: 10, standing: { 'fact-trauma': 1 }, risk: 25,
  },
};

const MIN_RISK = 5;
const RISK_PER_HACKING = 3;
export const riskOf = (errand: Errand, hacking: number, weather = 0) =>
  Math.max(MIN_RISK, errand.risk + weather - RISK_PER_HACKING * hacking);

/** Wear of a trip without trouble */
export const SMOOTH_DAMAGE = 3;

/** What an errand will bring, decided when the drone leaves. Trouble halves the pay. */
export function flyErrand(errand: Errand, model: DroneModel, hacking: number, weather = 0, random = Math.random) {
  const trouble = random() * 100 < riskOf(errand, hacking, weather);
  const damage = trouble ? 25 + Math.floor(random() * 21) : SMOOTH_DAMAGE;
  return {
    credits: trouble ? Math.floor(errand.credits / 2) : errand.credits,
    damage: model.sturdy ? Math.ceil(damage / 2) : damage,
  };
}

/** Below this a drone cannot leave on an errand. At 0 it does not help either. */
export const MIN_FLYING = 30;
export const CHECK_DAMAGE = 10;
export const FIGHT_DAMAGE = 5;
export const DEFEAT_DAMAGE = 25;

const MACHINIST = 'track-machinist';
/** How many drones a courier can keep. */
export const slotsFor = (tier: number, trackId: string | null) =>
  Math.min(3, 1 + Math.floor(tier / 2)) + (trackId === MACHINIST ? 1 : 0);

/** A full repair costs this share of the price */
export const REPAIR_SHARE = 0.25;
export const repairPrice = (model: DroneModel, condition: number) => Math.ceil((model.price * REPAIR_SHARE * (100 - condition)) / 100);
export const salePrice = (model: DroneModel, condition: number) => Math.floor((model.price * 0.5 * condition) / 100);
