/** Jin Park: what they say, and when. See ../types.ts for how this works. */

import type { Node, Person } from '../types';

const nodes: Record<string, Node> = {
  greet: {
    text: [
      { text: 'Fresh. Still running, huh.', if: { notFlags: ['JIN_ALLY'] } },
      { text: 'What. I got a drop in ten minutes.', if: { notFlags: ['JIN_ALLY'] } },
      {
        text: 'Yo! Good timing. I was just about to hit this route.',
        if: { flags: ['JIN_ALLY'], notFlags: ['JIN_CHROME_REPOSSESSED', 'JIN_WENT_ROGUE'] },
      },
      {
        text: "There's my favorite competition. Keeping busy?",
        if: { flags: ['JIN_ALLY'], notFlags: ['JIN_CHROME_REPOSSESSED', 'JIN_WENT_ROGUE'] },
      },
      {
        text: '[a voice behind you, where nobody was] You still make a lot of noise, fresh.',
        if: { flags: ['JIN_WENT_ROGUE'] },
      },
      {
        text: '[walking, slowly, because that is how they walk now] Hey.',
        if: { flags: ['JIN_CHROME_REPOSSESSED'], notFlags: ['JIN_RECOVERED'] },
      },
      {
        text: "Baseline and still faster than half the board. Don't tell them.",
        if: { flags: ['JIN_RECOVERED'] },
      },
    ],
    next: 'hub',
  },
  hub: {
    options: [
      {
        text: 'I should have stopped that day.',
        if: { flags: ['JIN_NEUTRAL'], notFlags: ['JIN_ALLY'], minStanding: 8 },
        next: 'sorry',
      },
      { text: 'Know any good routes?', if: { flags: ['JIN_ALLY'] }, next: 'routes' },
      { text: 'Hear anything useful?', if: { flags: ['JIN_ALLY'] }, next: 'intel' },
      {
        text: "How's the debt situation?",
        if: { flags: ['KNOWS_JIN_DEBT'], notFlags: ['JIN_DEBT_RESOLVED', 'JIN_CHROME_REPOSSESSED'] },
        next: 'debt.check',
      },
      { text: 'How are you doing?', if: { flags: ['JIN_CHROME_SAVED'] }, next: 'saved.personal' },
      {
        text: "Ride with me. We'll get you back on your feet.",
        if: { flags: ['JIN_CHROME_REPOSSESSED', 'seen:JIN.lost'], story: { JIN_RECOVERY: 'none' } },
        next: 'lost.help_late',
      },
      {
        text: 'Race you to the corner.',
        if: { notFlags: ['JIN_CHROME_REPOSSESSED', 'JIN_WENT_ROGUE'] },
        check: { uses: 'DRIVING', difficulty: 5, fail: 'sprint.lost' },
        daily: true,
        next: 'sprint.won',
      },
      { text: 'Just passing through.' },
    ],
  },
  'first.1': { text: "Yo, you're the new meat? Cute. You got no chrome, no speed, no chance.", next: 'first.2' },
  'first.2': {
    text: '[bouncing on enhanced leg actuators] This is my route. Stay in your lane, fresh.',
    options: [
      { text: "We'll see about that.", standing: 5, next: 'first.challenge' },
      { text: "I'm just here to work.", next: 'first.humble' },
      { text: 'Get out of my way.', standing: -5, next: 'first.aggressive' },
    ],
  },
  'first.challenge': {
    text: "[grins] Oh for real? Got some fire in you. Alright, fresh. Let's see if you can back it up. Race to the Night Market. First one there gets the contract.",
    next: 'race.start',
  },
  'first.humble': {
    text: "Nah, you ain't 'just here to work.' Nobody is. You want what I want—credits, chrome, respect. Difference is, I'm not lying to myself about it.",
    next: 'first.humble_2',
  },
  'first.humble_2': { text: '[shrugs] Whatever. Race or step aside. I got a delivery to make.', next: 'race.start' },
  'first.aggressive': {
    text: "[eyes narrow, stops bouncing] You want trouble? 'Cause I can do trouble. Got more chrome than you got attitude, fresh.",
    next: 'first.aggressive_2',
  },
  'first.aggressive_2': {
    text: "[forces a smile] But nah. We'll settle this on the route. Better hope you're faster than your mouth.",
    next: 'race.start',
  },
  'crash.1': {
    text: '[Jin lies against a wall, leg sparking, augment clearly damaged]',
    next: 'crash.2',
    flags: ['RACED_JIN'],
  },
  'crash.2': {
    text: "[pained, trying to hide it] Tch. Just a glitch. I'm fine. Go finish your delivery, fresh.",
    options: [
      { text: "You're not fine. Let me help.", next: 'crash.help' },
      { text: '[Continue to delivery point]', next: 'crash.leave' },
      { text: 'Not so fast now, are you?', standing: -15, next: 'crash.mock' },
    ],
  },
  'crash.help': {
    text: "[surprised, guard dropping] Why? We're competing. You should... you should leave me.",
    options: [
      { text: "Competition isn't worth someone getting hurt.", standing: 20, next: 'crash.help_accept' },
      { text: "I'll still beat you next time. Come on.", standing: 15, next: 'crash.help_accept' },
    ],
  },
  'crash.help_accept': {
    text: '[quiet, mask dropping] ...Thanks. Seriously. I... I owe you.',
    flags: ['JIN_ALLY'],
    next: 'crash.help_3',
  },
  'crash.help_3': { text: "[as you help them up] Name's Jin. Jin Park. I was wrong about you, fresh. Maybe you're alright." },
  'crash.leave': {
    text: "[watches you go, expression hardening] Yeah. That's how it works, right? Every courier for themselves.",
    flags: ['JIN_NEUTRAL'],
    next: 'crash.leave_2',
  },
  'crash.leave_2': { text: '[Jin struggles to their feet alone as you disappear into the streets]' },
  'crash.mock': {
    text: "[anger flashing through pain] You think this is funny? I'll remember this. I'll remember you.",
    flags: ['JIN_ENEMY'],
    next: 'crash.mock_2',
  },
  'crash.mock_2': { text: "[quieter, dangerous] Watch your back, fresh. This ain't over." },
  'enemy.1': {
    text: [
      { text: "You. I remember what you did. Or didn't do. Watch your back." },
      { text: '[crosses arms] Got nerve showing your face.' },
    ],
    options: [
      { text: "Look, about before... I'm sorry.", next: 'enemy.apology' },
      {
        text: '[Hand over the money for the repair]',
        cost: { credits: 300, type: 'DEBT_PAYMENT', for: "Jin's repair" },
        standing: 25,
        next: 'enemy.paid',
      },
      { text: 'I did what I had to do.', standing: -5, next: 'enemy.defensive' },
      { text: 'Keep talking. See what happens.', standing: -10, next: 'enemy.threaten' },
    ],
  },
  'enemy.apology': {
    text: "[surprised, then bitter] Sorry don't fix a fried augment. Sorry don't pay for the repairs. Sorry don't give back the time I lost while you took my contracts.",
    next: 'enemy.apology_2',
  },
  'enemy.apology_2': {
    text: "[quieter] But... whatever. Maybe if you actually do something to make up for it someday, I'll believe it.",
    standing: 5,
  },
  'enemy.defensive': { text: "Sure you did. Just like I'm doing what I have to do now. [walks away] Stay out of my routes." },
  'enemy.threaten': {
    text: '[enhanced legs tense, ready to run or fight] You really want to go there? Fine. This stops being professional.',
  },
  'loan.1': {
    text: "[catches your arm] Yo, hold up. I heard you took a corpo loan.",
    next: 'loan.2',
  },
  'loan.2': {
    text: "Don't do what I did. It looks good at first. Easy credits, a nice voice on the phone. But miss one date and they sit on your pay. [bitter] You work twice as hard just to stay where you are.",
    options: [
      { text: "Thanks for the warning. I'll be careful.", standing: 5, next: 'loan.thanks' },
      { text: 'I need the edge to compete.', next: 'loan.need' },
    ],
  },
  'loan.thanks': {
    text: '[relieved] Good. Pay it early, then buy your chrome outright, even if it takes longer. Your future self will thank you.',
  },
  'loan.need': {
    text: "[sighs] That's what I told myself. Just... read the fine print. Every word. And if it sounds too good, it's a trap.",
  },
  'debt.1': {
    text: "[finds you in private, different from usual] Hey. I... I need to talk. In person. It's urgent.",
    next: 'debt.2',
  },
  'debt.2': {
    text: "[voice cracking] They're coming for my chrome. Nakamura. All of it. I can't... I can't make the payments anymore.",
    options: [
      { text: 'Slow down. Tell me everything.', standing: 5, next: 'debt.explain' },
      { text: 'How much do you owe?', next: 'debt.explain' },
    ],
  },
  'debt.explain': {
    text: "Twenty thousand. To Nakamura's augment division. I got the loan when I was twenty—corpo program for promising couriers. 'Invest in yourself,' they said. 'Move up the tiers.'",
    next: 'debt.explain_2',
  },
  'debt.explain_2': {
    text: "[laughs bitterly] The interest never stops. I've been running double shifts for years and I barely cover minimum payments. Now they've called the loan. If I miss the deadline...",
    flags: ['KNOWS_JIN_DEBT'],
    next: 'debt.explain_3',
  },
  'debt.explain_3': {
    text: "[voice breaks] They'll repossess my chrome. All of it. I'll be back to baseline. Back to Tier 0. Six years of work, gone. 아이고...",
    options: [
      { text: 'How much do you need right now?', next: 'debt.money' },
      { text: 'Maybe we can negotiate with Nakamura.', next: 'debt.negotiate' },
      {
        text: 'What if you disappeared? Went off-grid?',
        if: { flags: ['KNOWS_GHOST_NETWORK'] },
        next: 'debt.disappear',
      },
      { text: "I'm sorry, Jin. I can't help with this.", standing: -10, next: 'debt.refuse' },
    ],
    start: 'JIN_DEBT',
  },
  'debt.4': {
    text: '[Jin waits, not looking at you.]',
    options: [
      { text: 'How much do you need right now?', next: 'debt.money' },
      { text: 'Maybe we can negotiate with Nakamura.', next: 'debt.negotiate' },
      {
        text: 'What if you disappeared? Went off-grid?',
        if: { flags: ['KNOWS_GHOST_NETWORK'] },
        next: 'debt.disappear',
      },
      { text: "I'm sorry, Jin. I can't help with this.", standing: -10, next: 'debt.refuse' },
    ],
  },
  'debt.money': {
    text: "Five thousand. That would buy me time—restructure the loan, get them off my back. But that's... that's a lot to ask. I know.",
    options: [
      {
        text: "I'll cover it.",
        standing: 30,
        cost: { credits: 5000, type: 'DEBT_PAYMENT', for: "Jin's loan" },
        next: 'debt.pay',
      },
      { text: 'I can help, but not that much.', next: 'debt.partial' },
      { text: "Let's find another way.", next: 'debt.4' },
    ],
  },
  'debt.pay': {
    text: "[stunned] You... for real? Why would you... [tears up] I don't know how to... thank you. I'll pay you back. Every credit. I swear.",
    flags: ['JIN_DEBT_RESOLVED', 'JIN_CHROME_SAVED', 'JIN_DEBT_PLAN'],
    next: 'debt.pay_2',
    finish: 'JIN_DEBT',
  },
  'debt.pay_2': { text: "You just saved my life. I don't know how to repay that. But I won't forget. Ever." },
  'debt.partial': {
    text: "[nods, still grateful] Every credit helps. Give me a few days. I'll run everything on the board, sell what I can, and we see how short I am. You're... you're a real one.",
    flags: ['JIN_DEBT_PLAN', 'JIN_PLAN_SHARE'],
  },
  'debt.negotiate': {
    text: "Negotiate? With Nakamura? [bitter laugh] They don't negotiate with couriers. But... maybe if someone talked to the right people. I can get us a meeting. Give me a few days.",
    flags: ['JIN_DEBT_PLAN', 'JIN_PLAN_TALK'],
  },
  'debt.disappear': {
    text: "[surprised] Off-grid? Like... the Ghost Network? I've heard rumors but... could I even do that? Leave everything behind?",
    next: 'debt.disappear_2',
  },
  'debt.disappear_2': {
    text: "[considers it] No more Algorithm. No more debt collectors. But also no more... anything. Everyone I know. [pause] Maybe that's not such a bad trade. Give me a few days to say goodbye without saying it.",
    flags: ['JIN_DEBT_PLAN', 'JIN_PLAN_GHOST'],
  },
  'debt.refuse': {
    text: "[mask goes up, hurt hidden behind coldness] Yeah. No, I get it. Everyone's got their own problems, right?",
    next: 'debt.refuse_2',
  },
  'debt.refuse_2': {
    text: "[turns away] I'll figure it out. I always do.",
    flags: ['JIN_CHROME_REPOSSESSED'],
    fail: 'JIN_DEBT',
  },
  'saved.1': {
    text: 'Hey. Nakamura sent the letter. Paid, closed, stamped. [holds it up like it might bite] I keep reading it.',
    next: 'saved.2',
  },
  'saved.2': {
    text: "[serious] Whatever you need, whenever you need it—I'm there. No questions. That's a promise.",
    next: 'hub',
  },
  'saved.personal': {
    text: "[genuine smile] Better. Really better. Nakamura's off my back, I'm rebuilding savings, and I got someone who actually gives a damn about me. That last part's the rarest.",
    standing: 5,
    next: 'hub',
  },
  'rogue.1': {
    text: '[emerges from shadows, looking different—calmer, less chrome-obsessed] Well, well. Look who found the quiet places.',
    next: 'rogue.2',
    flags: ['GHOST_NETWORK_CONTACT'],
  },
  'rogue.2': {
    text: 'No Algorithm out here. No debt collectors. No ratings to chase. Just... quiet. And community. The Ghost Network takes care of its own.',
    options: [
      { text: 'Do you miss the life?', next: 'rogue.miss' },
      { text: 'You look happy.', standing: 5, next: 'rogue.happy' },
    ],
  },
  'rogue.miss': {
    text: "[considers] The adrenaline, sometimes. The speed. But the stress? The debt? The constant competition? Nah. I don't miss that at all.",
    next: 'rogue.end',
  },
  'rogue.happy': {
    text: '[soft smile] I am. For the first time since I started running. Thanks to you. You showed me there was another way.',
    next: 'rogue.end',
  },
  'rogue.end': { text: 'If you ever want to leave the Algorithm behind... you know where to find me. 화이팅, friend.' },
  'lost.1': { text: '[Jin sits alone in a corner of a cheap bar. Baseline. No chrome. Eyes hollow.]', next: 'lost.2' },
  'lost.2': { text: "[doesn't look up] Hey. Heard you're doing well. Good for you.", next: 'lost.3' },
  'lost.3': {
    text: "[bitter laugh] Look at me. Back to nothing. Six years. All that work. And now I'm slower than a fresh meat with no chrome.",
    options: [
      { text: "It's not too late. I can help you get back on your feet.", next: 'lost.help_late' },
      { text: "I'm sorry, Jin.", next: 'lost.sorry' },
    ],
  },
  'lost.help_late': {
    text: "[looks up, something sparking in dead eyes] ...Why? I'm nobody now. Can't help you. Can't race. Can't do anything.",
    next: 'lost.help_late_2',
  },
  'lost.help_late_2': { text: '[voice cracking] You really mean that? After everything?', standing: 15, start: 'JIN_RECOVERY' },
  'lost.sorry': { text: '[shrugs] Yeah. Me too.', next: 'lost.sorry_2' },
  'lost.sorry_2': { text: '[turns back to drink] Go run your routes. One of us should make it.' },
  'gathering.1': {
    text: "[finds you in the crowd, chrome upgraded but tasteful] Look at you. Tier 9. Never thought I'd see it.",
    next: 'gathering.2',
  },
  'gathering.2': {
    text: "I wouldn't be here without you. Literally. I'd be baseline, broken, or worse. Whatever happens next... I wanted you to know that.",
    next: 'gathering.3',
  },
  'gathering.3': {
    text: "[grins] So. Ready to change the world? 'Cause I got your back. Whatever you decide.",
    standing: 10,
  },
  'race.start': {
    text: '[The light changes. Jin goes on foot. On those legs, that is not a handicap.]',
    start: 'FRESH_MEAT',
    options: [
      {
        text: '[Open the throttle and take the main road]',
        check: { uses: 'DRIVING', difficulty: 4, fail: 'race.behind' },
        next: 'race.ahead',
      },
      {
        text: '[Cut through the fish market. They know you there]',
        check: { uses: 'STREETWISE', difficulty: 4, fail: 'race.behind' },
        next: 'race.ahead',
      },
      {
        text: '[Hang back and watch for the weak step]',
        check: { uses: 'OBSERVATION', difficulty: 4, fail: 'race.behind' },
        next: 'race.ahead',
      },
    ],
  },
  'race.ahead': { text: '[You come out of the last corner first. Then, behind you, metal screams.]', next: 'crash.1' },
  'race.behind': {
    text: '[Forty metres. Fifty. They are gone, and they know it. Then a leg locks in mid-stride, and Jin meets a wall at full speed.]',
    next: 'crash.1',
  },
  'enemy.paid': {
    text: "[counts it, twice] ...This is exactly what it cost. How did you... [puts it away] Fine. We're square. Square isn't friends. But it's square.",
    flags: ['JIN_SQUARED'],
  },
  'sorry': {
    text: "[stops bouncing] ...Yeah. You should have. [a long breath] Nobody ever says that, you know? They say 'that's the job.' [holds out a fist] Jin Park. Let's start over.",
    standing: 12,
    flags: ['JIN_ALLY'],
    next: 'hub',
  },
  'routes': {
    text: [
      {
        text: "[grins] For you? There's a shortcut through the maintenance tunnels near Red Harbor. Most couriers don't know about it. Watch for the drone patrols though.",
      },
      {
        text: "Beat three quarters of the clock and they pay you extra. Most people coast at the end. Don't coast.",
      },
    ],
    next: 'hub',
  },
  'intel': {
    text: [
      {
        text: "Old Stripe changes half his rack every day. If you see a Ripper, buy it. It won't be there tomorrow.",
      },
      { text: "A helmet is ugly. So is a head without one. Heights has them, so does Dot's place." },
      {
        text: "Vials. Everybody drops the vials. Learn to drive before you take medical, and you'll never be out of work.",
      },
    ],
    next: 'hub',
  },
  'debt.check': {
    text: "[deflects] It's... fine. I'm handling it. Just gotta run more contracts, right? Ha. 화이팅.",
    next: 'hub',
  },
  'sprint.won': {
    text: '[catches up, laughing, out of breath] Best of three! [beat] Tomorrow. Best of three tomorrow.',
    standing: 3,
    next: 'hub',
  },
  'sprint.lost': {
    text: '[already leaning on the corner when you get there, examining their nails] Oh, hey. You made it.',
    next: 'hub',
  },
  'settle.share': {
    text: "[tips out a bag of chips on the table] That's everything. I sold the bike. I sold the good jacket. [quiet] I'm twenty-five hundred short.",
    options: [
      {
        text: 'Not any more.',
        cost: { credits: 2500, type: 'DEBT_PAYMENT', for: "Jin's loan" },
        standing: 25,
        next: 'settle.paid',
      },
      { text: "I don't have it, Jin.", next: 'settle.lost' },
    ],
  },
  'settle.paid': {
    text: "[stares at the pile as if it might add up differently] That's it. That's all of it. [wipes face with a sleeve] Okay. Okay! Come with me? I want somebody to see me hand it over.",
    finish: 'JIN_DEBT',
    flags: ['JIN_DEBT_RESOLVED', 'JIN_CHROME_SAVED'],
  },
  'settle.talk': {
    text: '[Forty-first floor. A Nakamura collections manager turns a tablet around. Twenty thousand, in very small type.] "Your friend signed this. What is there to discuss?"',
    options: [
      {
        text: '[Walk them through their own numbers: what the legs fetch, and what Jin earns]',
        check: { uses: 'RSN', difficulty: 5, fail: 'settle.refused' },
        next: 'settle.deal',
      },
      {
        text: '[Wonder aloud which newsfeed likes stories about loans to twenty-year-olds]',
        check: { uses: 'STREETWISE', difficulty: 5, fail: 'settle.refused' },
        next: 'settle.deal',
      },
      {
        text: '[Put ¥5,000 on the table]',
        cost: { credits: 5000, type: 'DEBT_PAYMENT', for: "Jin's loan" },
        standing: 20,
        next: 'settle.bought',
      },
    ],
  },
  'settle.deal': {
    text: '[The manager reads for a long time.] "Interest frozen. Fixed payments. This conversation did not happen." [In the lift, Jin says nothing for thirty floors. Then:] You\'re terrifying. Never stop.',
    standing: 20,
    finish: 'JIN_DEBT',
    flags: ['JIN_DEBT_RESOLVED', 'JIN_CHROME_SAVED'],
  },
  'settle.bought': {
    text: '[The chips vanish into a drawer.] "A gesture of good faith. We will restructure the rest." [Jin holds it together until the lift doors close.] I\'ll pay you back. Every credit. I swear.',
    finish: 'JIN_DEBT',
    flags: ['JIN_DEBT_RESOLVED', 'JIN_CHROME_SAVED'],
  },
  'settle.refused': {
    text: '"The contract is clear. Five thousand now, or we take the security back." [The manager looks at Jin\'s legs, and only at the legs.]',
    options: [
      {
        text: '[Put ¥5,000 on the table]',
        cost: { credits: 5000, type: 'DEBT_PAYMENT', for: "Jin's loan" },
        standing: 20,
        next: 'settle.bought',
      },
      { text: '[There is nothing left to say]', next: 'settle.lost' },
    ],
  },
  'settle.ghost': {
    text: "[Two in the morning, under the bridge at Red Harbor. Jin has one bag.] Somebody meets me on the other side. I just have to not exist for six blocks. Nakamura's got a drone up. You going to help me not exist?",
    options: [
      {
        text: '[Lead them through the storm drains]',
        check: { uses: 'STEALTH', difficulty: 5, fail: 'settle.caught' },
        next: 'settle.gone',
      },
      {
        text: '[Give the drone something else to look at]',
        check: { uses: 'HACKING', difficulty: 5, fail: 'settle.caught' },
        next: 'settle.gone',
      },
    ],
  },
  'settle.gone': {
    text: "[A hatch opens where there was only wall. Jin looks back once.] They'll say I'm dead. Don't believe it, okay? [grins] And I still think I'd have won that race.",
    standing: 20,
    finish: 'JIN_DEBT',
    flags: ['JIN_DEBT_RESOLVED', 'JIN_WENT_ROGUE'],
  },
  'settle.caught': {
    text: '[Light, from above, white and total. A calm voice asks Jin Park to lie down.]',
    next: 'settle.lost',
  },
  'settle.lost': {
    text: "[They do it in a van. It takes eleven minutes. Jin doesn't make a sound, and that is the worst part.]",
    fail: 'JIN_DEBT',
    flags: ['JIN_CHROME_REPOSSESSED'],
  },
  'recover.1': {
    text: "[jogs up. Actually jogs] Five runs. Baseline. My lungs are on fire and my knees are, like, eighty years old. [can't stop smiling] Dispatch gave me my own route this morning.",
    next: 'recover.2',
  },
  'recover.2': {
    text: "No loan. No chrome. Slow as anything. And every step of it's mine. [punches your arm] You did that. Don't argue.",
    finish: 'JIN_RECOVERY',
    flags: ['JIN_RECOVERED'],
    next: 'hub',
  },
};

export const jin: Person = {
  code: 'JIN',
  name: 'Jin Park',
  role: 'Courier, and your competition',
  about: 'Fast, loud, and in debt for the legs that make them fast. Always moving.',
  known: { if: { story: { FIRST_RUN: 'done' } }, hint: 'Finish your first run for Dispatcher Chen.' },
  stages: [
    { from: -100, name: 'Enemy' },
    { from: 0, name: 'Rival' },
    { from: 21, name: 'Friendly rival' },
    { from: 51, name: 'Ally' },
    { from: 81, name: 'True friend' },
  ],
  perk: { standing: 51, text: 'Jin shows you how they take a corner: +1 Driving' },
  scenes: [
    { id: 'first', start: 'first.1', priority: 100, once: true },
    {
      id: 'settle-share',
      start: 'settle.share',
      when: { story: { JIN_DEBT: 'ready' }, flags: ['JIN_PLAN_SHARE'] },
      priority: 90,
    },
    {
      id: 'settle-talk',
      start: 'settle.talk',
      when: { story: { JIN_DEBT: 'ready' }, flags: ['JIN_PLAN_TALK'] },
      priority: 90,
    },
    {
      id: 'settle-ghost',
      start: 'settle.ghost',
      when: { story: { JIN_DEBT: 'ready' }, flags: ['JIN_PLAN_GHOST'] },
      priority: 90,
    },
    { id: 'recover', start: 'recover.1', when: { story: { JIN_RECOVERY: 'ready' } }, priority: 90 },
    {
      id: 'debt',
      start: 'debt.1',
      when: { minTier: 4, minStanding: 30, flags: ['JIN_ALLY'] },
      priority: 70,
      once: true,
    },
    // Set when a courier borrows from a corporation (src/api/contracts/loans.ts)
    { id: 'loan', start: 'loan.1', when: { flags: ['JIN_ALLY', 'CORPO_LOAN'] }, priority: 65, once: true },
    { id: 'lost', start: 'lost.1', when: { flags: ['JIN_CHROME_REPOSSESSED'] }, priority: 60, once: true },
    {
      id: 'gathering',
      start: 'gathering.1',
      when: { minTier: 9, flags: ['JIN_CHROME_SAVED'] },
      priority: 60,
      once: true,
    },
    { id: 'rogue', start: 'rogue.1', when: { flags: ['JIN_WENT_ROGUE'] }, priority: 50, once: true },
    { id: 'saved', start: 'saved.1', when: { flags: ['JIN_CHROME_SAVED'] }, priority: 50, once: true },
    { id: 'enemy', start: 'enemy.1', when: { flags: ['JIN_ENEMY'], notFlags: ['JIN_SQUARED'] }, priority: 5 },
    { id: 'greet', start: 'greet', priority: 0 },
  ],
  nodes,
};
