/**
 * Surge Protocol - Talking to people
 *
 * The rules and the writing are in src/game/story. This loads what they need
 * and saves each turn in one batch: the first statement moves the conversation
 * on, and the rest only counts if it did.
 */

import { nanoid } from 'nanoid';
import { getSkillCheckData, xpStatement } from '../../db';
import { ledgerStatement, type Guard } from '../../db/money';
import { getAttributeModifier } from '../../game/mechanics/dice';
import { rollSkillCheck, skillCheckOdds } from '../../game/mechanics/skillCheck';
import {
  hasNews, isKnown, openOptions, PEOPLE, stageOf, stepProgress, STORIES, storyStatus, Turn,
  type Person, type PersonCode, type State, type StoryCode,
} from '../../game/story';

export class StoryError extends Error {
  constructor(public code: string, message: string, public status: 400 | 404 | 409 = 400) {
    super(message);
  }
}

interface PersonRow {
  person: PersonCode;
  standing: number;
  last_talked_on: string | null;
  node: string | null;
  lines: string;
  turn: number;
}

interface Loaded {
  state: State;
  rows: Partial<Record<PersonCode, PersonRow>>;
}

const codes = Object.keys(PEOPLE) as PersonCode[];
const today = () => new Date().toISOString().slice(0, 10);

async function load(db: D1Database, characterId: string): Promise<Loaded> {
  const [me, people, flags, stories] = await Promise.all([
    db
      .prepare(
        `SELECT c.current_tier AS tier, c.current_humanity AS humanity, c.max_humanity AS maxHumanity,
                c.total_deliveries AS deliveries, c.perfect_deliveries AS perfect,
                COALESCE(f.primary_currency_balance, 0) AS credits
         FROM characters c LEFT JOIN character_finances f ON f.character_id = c.id WHERE c.id = ?`
      )
      .bind(characterId)
      .first<Pick<State, 'tier' | 'humanity' | 'maxHumanity' | 'deliveries' | 'perfect' | 'credits'>>(),
    db.prepare('SELECT * FROM character_people WHERE character_id = ?').bind(characterId).all<PersonRow>(),
    db.prepare('SELECT flag, set_on FROM character_flags WHERE character_id = ?')
      .bind(characterId).all<{ flag: string; set_on: string }>(),
    db.prepare('SELECT story, status, start_deliveries, start_perfect FROM character_stories WHERE character_id = ?')
      .bind(characterId)
      .all<{ story: StoryCode; status: 'ACTIVE' | 'DONE' | 'FAILED'; start_deliveries: number; start_perfect: number }>(),
  ]);
  if (!me) throw new StoryError('NOT_FOUND', 'Character not found', 404);

  const rows = Object.fromEntries(people.results.map((p) => [p.person, p])) as Loaded['rows'];
  const day = today();
  return {
    rows,
    state: {
      ...me,
      flags: new Set(flags.results.map((f) => f.flag)),
      today: new Set(flags.results.filter((f) => f.set_on === day).map((f) => f.flag.replace(/^daily:/, ''))),
      stories: Object.fromEntries(
        stories.results.map((s) => [s.story, { status: s.status, deliveries: s.start_deliveries, perfect: s.start_perfect }])
      ),
      standing: Object.fromEntries(codes.map((code) => [code, rows[code]?.standing ?? 0])) as State['standing'],
    },
  };
}

/** The bonus on a roll, for a skill or for a bare attribute. */
async function checkBonus(db: D1Database, characterId: string, uses: string): Promise<{ name: string; bonus: number }> {
  const skill = await getSkillCheckData(db, characterId, uses);
  if (skill) return { name: skill.skillName, bonus: skill.totalBonus };
  const attribute = await db
    .prepare(
      `SELECT ad.name, ca.current_value + ca.bonus_from_augments + ca.bonus_from_items
              + ca.bonus_from_conditions + ca.temporary_modifier AS value
       FROM attribute_definitions ad
       LEFT JOIN character_attributes ca ON ca.attribute_id = ad.id AND ca.character_id = ? WHERE ad.code = ?`
    )
    .bind(characterId, uses)
    .first<{ name: string; value: number | null }>();
  if (!attribute) throw new Error(`Unknown check: ${uses}`);
  return { name: attribute.name, bonus: getAttributeModifier(attribute.value ?? 1) };
}

function describeOverview({ state, rows }: Loaded) {
  return {
    people: codes.map((code) => {
      const person = PEOPLE[code];
      if (!isKnown(person, state)) return { code, name: person.name, role: person.role, hint: person.known!.hint };
      const standing = state.standing[code];
      const stage = stageOf(person, standing);
      return {
        code,
        name: person.name,
        role: person.role,
        about: person.about,
        standing,
        stage: stage.name,
        nextStageAt: stage.next,
        perk: { text: person.perk.text, at: person.perk.standing, active: standing >= person.perk.standing },
        news: hasNews(person, state),
        talking: !!rows[code]?.node,
      };
    }),
    stories: (Object.keys(STORIES) as StoryCode[]).flatMap((code) => {
      const progress = state.stories[code];
      if (!progress) return [];
      const story = STORIES[code];
      return {
        code,
        name: story.name,
        person: PEOPLE[story.person].name,
        summary: story.summary,
        status: storyStatus(code, state),
        steps: [
          ...story.steps.map((step) => ({ text: step.text, ...stepProgress(step, progress, state) })),
          { text: story.last, value: progress.status === 'DONE' ? 1 : 0, target: 1 },
        ],
        reward: { xp: story.reward.xp, credits: story.reward.credits },
      };
    }),
  };
}

async function describeConversation(
  db: D1Database, characterId: string, person: Person, state: State,
  at: { node: string | null; lines: string[]; turn: number }
) {
  return {
    person: person.code,
    turn: at.turn,
    lines: at.lines,
    options: !at.node
      ? []
      : await Promise.all(
          openOptions(person, at.node, state).map(async ({ index, option }) => {
            const check = option.check && (await checkBonus(db, characterId, option.check.uses));
            return {
              id: index,
              text: option.text,
              check: check ? { name: check.name, chance: skillCheckOdds(check.bonus, option.check!.difficulty) } : null,
              cost: option.cost?.credits ?? 0,
              affordable: state.credits >= (option.cost?.credits ?? 0),
            };
          })
        ),
  };
}

export const getOverview = async (db: D1Database, characterId: string) => describeOverview(await load(db, characterId));

async function findPerson(db: D1Database, characterId: string, code: string) {
  const person = PEOPLE[code as PersonCode];
  if (!person) throw new StoryError('NOT_FOUND', 'There is nobody by that name', 404);
  const loaded = await load(db, characterId);
  if (!isKnown(person, loaded.state)) throw new StoryError('NOT_MET', `You do not know them yet. ${person.known!.hint}`);
  return { person, loaded };
}

/** Start talking, or pick up a conversation that was left open. */
export async function talk(db: D1Database, characterId: string, code: string) {
  const { person, loaded } = await findPerson(db, characterId, code);
  const { state, rows } = loaded;
  const row = rows[person.code];

  if (row?.node && openOptions(person, row.node, state).length > 0) {
    const conversation = await describeConversation(db, characterId, person, state, {
      node: row.node, lines: JSON.parse(row.lines) as string[], turn: row.turn,
    });
    return { conversation, events: [], overview: describeOverview(loaded) };
  }

  const before = state.standing[person.code];
  const turn = new Turn(person, state);
  turn.begin(row?.last_talked_on !== today());
  return save(db, characterId, person, loaded, turn, { before, began: true });
}

/** Answer. `turn` is the one the player saw, so a second click does not answer the next line. */
export async function say(db: D1Database, characterId: string, code: string, answer: { turn: number; option: number }) {
  const { person, loaded } = await findPerson(db, characterId, code);
  const { state, rows } = loaded;
  const row = rows[person.code];
  if (!row?.node || row.turn !== answer.turn) throw movedOn();
  const option = openOptions(person, row.node, state).find((o) => o.index === answer.option)?.option;
  if (!option) throw new StoryError('NOT_AN_OPTION', 'You cannot say that now');
  if (option.cost && state.credits < option.cost.credits) {
    throw new StoryError('INSUFFICIENT_FUNDS', `That costs ¥${option.cost.credits.toLocaleString('en-US')}`);
  }

  let roll: { name: string; roll: number; total: number; difficulty: number; success: boolean } | null = null;
  if (option.check) {
    const { name, bonus } = await checkBonus(db, characterId, option.check.uses);
    roll = { name, difficulty: option.check.difficulty, ...rollSkillCheck(bonus, option.check.difficulty) };
  }

  const before = state.standing[person.code];
  const turn = new Turn(person, state);
  turn.say(row.node, answer.option, roll?.success ?? true);
  return { ...(await save(db, characterId, person, loaded, turn, { before, cost: option.cost })), roll };
}

const movedOn = () => new StoryError('MOVED_ON', 'The conversation has moved on', 409);

async function save(
  db: D1Database, characterId: string, person: Person, { state, rows }: Loaded, turn: Turn,
  { before, began = false, cost }: { before: number; began?: boolean; cost?: { credits: number; type: 'MEDICAL' | 'DEBT_PAYMENT'; for: string } }
) {
  const claim = nanoid();
  const seenTurn = rows[person.code]?.turn ?? 0;
  const day = today();
  const { changes, lines, node } = turn;
  const standing = state.standing[person.code];
  const mine: Guard = {
    sql: 'EXISTS (SELECT 1 FROM character_people WHERE character_id = ? AND claim = ?)', params: [characterId, claim],
  };
  const done = changes.ended.filter((e) => e.status === 'DONE').map((e) => STORIES[e.story]);
  const xp = done.reduce((sum, story) => sum + story.reward.xp, 0);

  const [, moved] = await db.batch([
    db.prepare('INSERT OR IGNORE INTO character_people (character_id, person) VALUES (?, ?)').bind(characterId, person.code),
    db
      .prepare(
        `UPDATE character_people
         SET turn = turn + 1, claim = ?, node = ?, lines = ?, standing = ?, times_talked = times_talked + ?, last_talked_on = ?
         WHERE character_id = ? AND person = ? AND turn = ?
           AND ? <= COALESCE((SELECT primary_currency_balance FROM character_finances WHERE character_id = ?), 0)`
      )
      .bind(
        claim, node, JSON.stringify(lines), standing, began ? 1 : 0, day,
        characterId, person.code, seenTurn, cost?.credits ?? 0, characterId
      ),
    ...[...changes.flags, ...changes.today.map((key) => `daily:${key}`)].map((flag) =>
      db
        .prepare(
          `INSERT INTO character_flags (character_id, flag, set_on) SELECT ?, ?, ? WHERE ${mine.sql}
           ON CONFLICT DO UPDATE SET set_on = excluded.set_on`
        )
        .bind(characterId, flag, day, ...mine.params)
    ),
    ...changes.started.map((story) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO character_stories (character_id, story, start_deliveries, start_perfect)
           SELECT ?, ?, ?, ? WHERE ${mine.sql}`
        )
        .bind(characterId, story, state.stories[story]!.deliveries, state.stories[story]!.perfect, ...mine.params)
    ),
    ...changes.ended.map(({ story, status }) =>
      db
        .prepare(
          `UPDATE character_stories SET status = ?, ended_at = datetime('now')
           WHERE character_id = ? AND story = ? AND ${mine.sql}`
        )
        .bind(status, characterId, story, ...mine.params)
    ),
    ...(changes.humanity !== 0
      ? [
          db
            .prepare(`UPDATE characters SET current_humanity = MIN(max_humanity, current_humanity + ?) WHERE id = ? AND ${mine.sql}`)
            .bind(changes.humanity, characterId, ...mine.params),
        ]
      : []),
    ...(xp > 0 ? [xpStatement(db, characterId, xp, mine)] : []),
    ...(cost ? moneyStatements(db, characterId, -cost.credits, cost.type, cost.for, mine) : []),
    ...done
      .filter((story) => story.reward.credits > 0)
      .flatMap((story) =>
        moneyStatements(db, characterId, story.reward.credits, 'MISSION_REWARD', `Story: ${story.name}`, mine)
      ),
  ]);
  if (moved!.meta.changes === 0) throw movedOn();

  // Money and tier changed in the database, and the overview and odds depend on them
  const after = await load(db, characterId);
  return {
    conversation: await describeConversation(db, characterId, person, after.state, { node, lines, turn: seenTurn + 1 }),
    events: [
      ...(standing !== before ? [{ type: 'STANDING' as const, person: person.name, change: standing - before }] : []),
      ...changes.started.map((story) => ({ type: 'STORY_STARTED' as const, name: STORIES[story].name })),
      ...changes.ended.map(({ story, status }) => ({
        type: status === 'DONE' ? ('STORY_DONE' as const) : ('STORY_FAILED' as const),
        name: STORIES[story].name,
        xp: status === 'DONE' ? STORIES[story].reward.xp : 0,
        credits: status === 'DONE' ? STORIES[story].reward.credits : 0,
      })),
      ...(changes.humanity !== 0 ? [{ type: 'HUMANITY' as const, change: changes.humanity }] : []),
      ...(cost ? [{ type: 'PAID' as const, credits: cost.credits }] : []),
    ],
    overview: describeOverview(after),
  };
}

function moneyStatements(
  db: D1Database, characterId: string, change: number,
  type: 'MEDICAL' | 'DEBT_PAYMENT' | 'MISSION_REWARD', description: string, guard: Guard
): D1PreparedStatement[] {
  const [earned, spent] = [Math.max(change, 0), Math.max(-change, 0)];
  return [
    db
      .prepare(
        `INSERT INTO character_finances (id, character_id, primary_currency_balance, total_earned_career, total_spent_career)
         SELECT ?, ?, ?, ?, ? WHERE ${guard.sql}
         ON CONFLICT(character_id) DO UPDATE SET
           primary_currency_balance = primary_currency_balance + excluded.primary_currency_balance,
           total_earned_career = total_earned_career + excluded.total_earned_career,
           total_spent_career = total_spent_career + excluded.total_spent_career,
           updated_at = datetime('now')`
      )
      .bind(nanoid(), characterId, change, earned, spent, ...guard.params),
    ledgerStatement(db, { characterId, type, change, description }, guard),
  ];
}
