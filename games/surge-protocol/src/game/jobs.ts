/**
 * Surge Protocol - Daily jobs
 *
 * Every tier gets three new jobs a day, the same for everyone in it. They are
 * put together from the templates below and the date. A courier can take each
 * one once. The first one comes with something extra if nothing breaks.
 */

import { pick, seeded } from './random';

interface Template {
  name: string;
  about: string;
  brief: string;
  type: string;
  faction: string;
  cargo: string;
  kg: number;
  /** Minutes on top of two per kilometre */
  slack: number;
  minTier: number;
  collect: [title: string, text: string];
  /** The skill check that makes the job what it is */
  check: [skill: string, title: string, text: string];
  fight?: [title: string, text: string];
  deliver: [title: string, text: string];
}

// {place} becomes a part of the city
const TEMPLATES: Template[] = [
  {
    name: 'Broth for {place}', about: 'A pot of soup, a grandmother, and a building without a lift.',
    brief: 'She will ask whether you have eaten.', type: 'DELIVERY_EXPRESS', faction: 'fact-union', cargo: 'FOOD_HOT',
    kg: 5, slack: 18, minTier: 1,
    collect: ['Pick up the pot', 'The lid is taped on. Twice.'],
    check: ['DRIVING', 'Take the corners gently', 'Soup remembers every pothole.'],
    deliver: ['Carry it up', 'Nine floors. She times you.'],
  },
  {
    name: 'Lost Property, {place}', about: 'Somebody left a prosthetic hand on a tram. They would like it back.',
    brief: 'It still waves at people.', type: 'DELIVERY_STANDARD', faction: 'fact-collective', cargo: 'PACKAGE_SMALL',
    kg: 2, slack: 25, minTier: 1,
    collect: ['Collect the hand', 'The clerk makes you sign for it. The hand signs too.'],
    check: ['OBSERVATION', 'Find the owner', 'The address is a food court.'],
    deliver: ['Return the hand', 'It fits. It is delighted.'],
  },
  {
    name: 'Eviction Papers for {place}', about: 'Omnideliver wants proof that somebody opened the door.',
    brief: 'They know you are coming. The whole street does.', type: 'DELIVERY_STANDARD', faction: 'fact-omni', cargo: 'DOCUMENT',
    kg: 1, slack: 25, minTier: 1,
    collect: ['Collect the papers', 'Forty envelopes, one signature.'],
    check: ['STREETWISE', 'Get somebody to open up', 'Nobody here has ever heard of anybody.'],
    deliver: ['Hand them over', 'You do not have to feel good about it.'],
  },
  {
    name: 'Insulin to {place}', about: 'The clinic is out, the depot is not, and the truck is stuck.',
    brief: 'Keep it cold and keep it moving.', type: 'DELIVERY_FRAGILE', faction: 'fact-trauma', cargo: 'MEDICAL_SUPPLIES',
    kg: 3, slack: 20, minTier: 1,
    collect: ['Collect the cool box', 'The light on the lid is green. For now.'],
    check: ['DRIVING', 'Cut through the jam', 'There is a gap. It is about your size.'],
    deliver: ['Reach the clinic', 'Somebody is already waiting with the needle.'],
  },
  {
    name: 'A Quiet Word in {place}', about: 'One envelope, no name on it, and a man who does not want to be found.',
    brief: 'If he runs, you were never there.', type: 'DEAD_DROP', faction: 'fact-circuit', cargo: 'UNKNOWN_SEALED',
    kg: 1, slack: 25, minTier: 1,
    collect: ['Take the envelope', 'It was in your bag already.'],
    check: ['STEALTH', 'Get in without being seen', 'Two windows are lit. One of them moves.'],
    deliver: ['Leave it on the table', 'He will know who sent it.'],
  },
  {
    name: 'Past the Barricade, {place}', about: 'Strike rations. The company has closed the road and hired some help.',
    brief: 'They were told to be firm.', type: 'DELIVERY_CONTESTED', faction: 'fact-union', cargo: 'PACKAGE_MEDIUM',
    kg: 9, slack: 28, minTier: 1,
    collect: ['Load the rations', 'Rice, bandages, and one very good cake.'],
    check: ['STREETWISE', 'Talk your way through', 'The first line wants a reason.'],
    fight: ['Go through the second line', 'The second line does not.'],
    deliver: ['Feed the strikers', 'The cake is gone before you have parked.'],
  },
  {
    name: 'Cold Storage, {place}', about: 'A drive with somebody on it. The Network calls this a transfer of residence.',
    brief: 'No magnets. We mean it.', type: 'DATA_TRANSFER', faction: 'fact-network', cargo: 'DATA_PHYSICAL',
    kg: 2, slack: 25, minTier: 2,
    collect: ['Collect the drive', 'It is warm. It hums when you hum.'],
    check: ['HACKING', 'Get past the door system', 'The door wants a password from 2061.'],
    deliver: ['Plug it in', 'A light comes on. Then all of them.'],
  },
  {
    name: 'The Saint of {place}', about: 'A small shrine with a large battery. Pilgrims are waiting.',
    brief: 'It will talk to you. Be polite.', type: 'DELIVERY_FRAGILE', faction: 'fact-saints', cargo: 'PACKAGE_MEDIUM',
    kg: 7, slack: 25, minTier: 2,
    collect: ['Collect the shrine', 'It knows your handle.'],
    check: ['DRIVING', 'Keep it level', 'It comments on your riding.'],
    deliver: ['Set it down', 'Somebody starts to sing.'],
  },
  {
    name: 'Evidence Room, {place}', about: 'The police lost a box. They would like nobody to know they lost a box.',
    brief: 'Do not open the box. Do not mention the box.', type: 'DELIVERY_COVERT', faction: 'fact-ncpd', cargo: 'UNKNOWN_SEALED',
    kg: 6, slack: 25, minTier: 2,
    collect: ['Collect the box', 'The seal is new. The box is not.'],
    check: ['OBSERVATION', 'Spot who is following', 'Someone else is looking for the box.'],
    deliver: ['Put it back', 'Shelf nine. It was always there.'],
  },
  {
    name: 'Tiger Tax, {place}', about: 'The Tigers collect on Tuesdays. Their driver did not come back.',
    brief: 'Count it in front of them.', type: 'DELIVERY_CONTESTED', faction: 'fact-tigers', cargo: 'CONTRABAND',
    kg: 8, slack: 28, minTier: 3,
    collect: ['Collect the bag', 'It is heavier than money should be.'],
    check: ['DRIVING', 'Shake off the bikes', 'They know the bag.'],
    fight: ['Keep the bag', 'They ask for it once.'],
    deliver: ['Hand it over', 'They count it. Slowly.'],
  },
  {
    name: 'Spare Parts for {place}', about: 'Lungs, mostly. The Collective would like them fresh.',
    brief: 'If one starts breathing, that is normal.', type: 'DELIVERY_HAZMAT', faction: 'fact-collective', cargo: 'BIOLOGICALS',
    kg: 12, slack: 30, minTier: 3,
    collect: ['Collect the tank', 'Do not tap the glass.'],
    check: ['HACKING', 'Fool the scanner', 'It counts eleven people on your bike.'],
    deliver: ['Deliver the tank', 'They thank you. So does the tank.'],
  },
];

const PLACES = [
  'the Hollows', 'Chrome Row', 'Old Tunnels', 'Dispatch Yards', 'Neon Mile', 'Relay Hill', 'Chapel Green', 'Stitch Alley',
  'Meridian Heights', 'Sector 7',
];

/** From tier 3 on, something always goes wrong on the way back. */
const TROUBLE: Array<[skill: string, title: string, text: string]> = [
  ['STREETWISE', 'Get past the roadblock', 'It was not there this morning. Nor was the toll.'],
  ['OBSERVATION', 'Notice what is wrong', 'The street is quiet. It is never quiet.'],
  ['DRIVING', 'Outrun the patrol', 'They have lights, sirens and a quota.'],
  ['STEALTH', 'Wait out the search', 'Torches. Dogs. One bored drone.'],
];

/** Cargo lost when a check goes wrong, in percent. It can be tried again. */
export const CARGO_DAMAGE_PER_FAILURE = 10;
/** Pay is multiplied by this for arriving in under three quarters of the time. */
export const EARLY_BONUS = 1.1;

/** Share of pay, XP and standing for doing the same standing mission again on one day. The last one goes for all after it. */
const REPEAT_PAY = [1, 0.5, 0.25, 0.1];
export const repeatPay = (doneToday: number) => REPEAT_PAY[doneToday] ?? REPEAT_PAY.at(-1)!;

export const JOBS_PER_DAY = 3;
/** Rises with what couriers can do: about two in three checks go well at every tier (`npm run balance`). */
const CHECKS = [4, 4, 5, 5, 6, 7, 8, 9, 10, 12];
const PAY = [130, 270, 520, 760, 1000];
const XP = [45, 85, 140, 190, 240];
const EXTRAS = ['item-medpatch', 'item-stim', 'item-trauma-kit'];
/** Per tier; tiers above 5 go on by the last step. */
const scale = (table: number[], tier: number) =>
  table[tier - 1] ?? table.at(-1)! + (tier - table.length) * (table.at(-1)! - table.at(-2)!);

export interface JobStep {
  type: 'INTERACT' | 'REACH_LOCATION' | 'SKILL_CHECK' | 'COMBAT';
  title: string;
  text: string;
  conditions: Record<string, unknown>;
}

export interface Job {
  id: string;
  name: string;
  about: string;
  brief: string;
  type: string;
  faction: string;
  cargo: string;
  kg: number;
  km: number;
  minutes: number;
  /** 1 to 10, for the badge on the card */
  difficulty: number;
  pay: number;
  xp: number;
  /** Item given when the cargo arrives without damage */
  extra: string | null;
  steps: JobStep[];
}

/** Ids carry the day, so yesterday's jobs can be told from today's. */
export const jobPrefix = (day: string) => `job-${day}-`;

export function jobsFor(day: string, tier: number): Job[] {
  const random = seeded(`jobs:${day}:${tier}`);
  const templates = TEMPLATES.filter((t) => t.minTier <= tier);
  return Array.from({ length: JOBS_PER_DAY }, (_, n) => {
    const [t] = templates.splice(Math.floor(random() * templates.length), 1) as [Template];
    const place = pick(PLACES, random);
    const km = 3 + tier + Math.floor(random() * 5);
    const harder = Math.floor(random() * 2);
    const difficulty = CHECKS[tier - 1]! + harder;
    const check = ([skill, title, text]: [string, string, string]): JobStep =>
      ({ type: 'SKILL_CHECK', title, text, conditions: { skill, difficulty } });
    const trouble = tier >= 3 ? pick(TROUBLE.filter(([skill]) => skill !== t.check[0]), random) : null;
    // A hard check, a fight and a long way are worth something
    const worth = 0.9 + harder * 0.1 + (t.fight ? 0.25 : 0) + random() * 0.2;
    return {
      id: `${jobPrefix(day)}t${tier}-${n + 1}`,
      name: t.name.replace('{place}', place.replace(/^the /, 'The ')),
      about: t.about,
      brief: t.brief,
      type: t.type,
      faction: t.faction,
      cargo: t.cargo,
      kg: t.kg,
      km,
      minutes: t.slack + 2 * km,
      difficulty: Math.min(10, difficulty),
      pay: Math.round((scale(PAY, tier) * worth) / 5) * 5,
      xp: Math.round((scale(XP, tier) * worth) / 5) * 5,
      extra: n === 0 ? EXTRAS[Math.min(tier, EXTRAS.length) - 1]! : null,
      steps: [
        { type: 'INTERACT', title: t.collect[0], text: t.collect[1], conditions: { target: 'pickup' } },
        { type: 'REACH_LOCATION', title: `Ride to ${place}`, text: `${km} kilometres. ${t.brief}`, conditions: { destination: 'district' } },
        check(t.check),
        ...(t.fight
          ? [{ type: 'COMBAT' as const, title: t.fight[0], text: t.fight[1], conditions: { encounter: 'enc-ambush' } }]
          : []),
        ...(trouble ? [check(trouble)] : []),
        { type: 'INTERACT', title: t.deliver[0], text: t.deliver[1], conditions: { target: 'dropoff' } },
      ],
    };
  });
}
