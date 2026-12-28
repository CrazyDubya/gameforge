/** Dispatcher Chen: what they say, and when. See ../types.ts for how this works. */

import type { Node, Person } from '../types';

const nodes: Record<string, Node> = {
  greet: {
    text: [
      { text: "Job's on the board. Standard rates. Questions?", if: { maxStanding: 20 } },
      {
        text: 'New courier. Prove yourself. Everyone starts somewhere.',
        if: { maxStanding: 20, maxTier: 2 },
      },
      { text: 'Back already? Good turnaround time.', if: { minStanding: 21, maxStanding: 50 } },
      {
        text: 'Back again. Good. Consistent couriers are valuable.',
        if: { minStanding: 21, maxStanding: 50 },
      },
      { text: "There's the kid. How's the road treating you?", if: { minStanding: 51, minHumanity: 60 } },
      { text: "Back in one piece. That's what I like to see.", if: { minStanding: 51, minHumanity: 60 } },
      { text: "Coffee's fresh. Help yourself. You've earned it.", if: { minStanding: 51 } },
      {
        text: "When's the last time you slept? Real sleep, not stim crash.",
        if: { minStanding: 21, maxHumanity: 59 },
      },
      { text: "Whatever happens today, you're one of mine. That means something.", if: { minStanding: 81 } },
    ],
    next: 'hub',
  },
  hub: {
    options: [
      { text: 'Got any work?', next: 'work' },
      { text: 'Any advice?', next: 'advice' },
      { text: 'Tell me about yourself.', if: { maxStanding: 29 }, next: 'past.little' },
      { text: 'Tell me about yourself.', if: { minStanding: 30, maxStanding: 59 }, next: 'past.some' },
      { text: 'Tell me about yourself.', if: { minStanding: 60 }, next: 'past.all' },
      {
        text: 'Who is Ming?',
        if: { minStanding: 60, minTier: 4, notFlags: ['KNOWS_CHEN_DAUGHTER_FATE'] },
        next: 'past.ming',
      },
      { text: 'Any rumors?', next: 'rumors' },
      {
        text: 'Anything I should not repeat?',
        if: { minStanding: 21, minTier: 3, notFlags: ['KNOWS_GHOST_NETWORK'] },
        next: 'rumors.ghost',
      },
      {
        text: "About those flowers. I'll take them.",
        if: {
          minStanding: 60,
          minTier: 4,
          flags: ['KNOWS_CHEN_DAUGHTER_FATE', 'seen:CHEN.memory'],
          story: { MEMORY_RUN: 'none' },
        },
        start: 'MEMORY_RUN',
        next: 'memory.accept',
      },
      { text: '[Leave]' },
    ],
  },
  'first.1': {
    text: "You got the look. Desperate, hungry, like you'd run through fire for a hundred credits. Good. You'll need that out there.",
    options: [
      { text: 'I just need work.', standing: 2, next: 'first.3' },
      { text: "I'm not desperate.", next: 'first.4' },
      { text: 'Tell me about the job.', standing: 3, next: 'first.5' },
    ],
  },
  'first.3': { text: "Don't we all.", next: 'first.3b' },
  'first.3b': {
    text: "[taps terminal] Board's got starter runs. Medical supplies. Hot noodles. Pick one. Simple. Try not to die.",
    start: 'FIRST_RUN',
  },
  'first.4': {
    text: "Sure you're not. [beat] Everyone in this line is desperate. That's why we're here. Now, you want work or not?",
    options: [
      { text: 'I just need work.', standing: 2, next: 'first.3' },
      { text: "I'm not desperate.", next: 'first.4' },
      { text: 'Tell me about the job.', standing: 3, next: 'first.5' },
    ],
  },
  'first.5': {
    text: "Smart. Ask questions, learn the game. Courier work is simple: package A to location B, get paid, don't get killed. The Algorithm handles routing. You just run.",
    options: [
      { text: "What's the Algorithm?", next: 'first.7' },
      { text: 'What are the dangers?', next: 'first.8' },
      { text: "I'm ready. Give me a job.", next: 'first.3b' },
    ],
  },
  'first.7': {
    text: "The Algorithm? It's... everything. The city's operating system. Routes your packages, tracks your rating, decides what jobs you qualify for. Knows you better than you know yourself, eventually.",
    next: 'first.7b',
  },
  'first.7b': {
    text: "[quieter] Some couriers think of it as a god. Others think of it as a cage. You'll figure out which one you believe soon enough.",
    options: [
      { text: "What's the Algorithm?", next: 'first.7' },
      { text: 'What are the dangers?', next: 'first.8' },
      { text: "I'm ready. Give me a job.", next: 'first.3b' },
    ],
  },
  'first.8': {
    text: "Gangs, mostly. The Hollows isn't corporate territory—Chrome Saints in the southwest, Razor Collective in the northeast. They let couriers through, mostly. Mostly.",
    next: 'first.8b',
  },
  'first.8b': {
    text: "Then there's the chrome. The more augments you get, the faster you run, the higher you climb. But every upgrade costs something. Not just credits. Remember that.",
    options: [
      { text: "What's the Algorithm?", next: 'first.7' },
      { text: 'What are the dangers?', next: 'first.8' },
      { text: "I'm ready. Give me a job.", next: 'first.3b' },
    ],
  },
  'concern.1': {
    text: 'You okay, kid? You seem... different.',
    options: [
      { text: "I'm fine.", next: 'concern.response_fine' },
      { text: "It's been rough.", standing: 5, next: 'concern.response_honest' },
      { text: 'Just need more work.', next: 'concern.response_work' },
    ],
  },
  'concern.response_fine': {
    text: '[long look] Sure you are. Just... watch yourself out there.',
    options: [
      { text: "I'm fine.", next: 'concern.response_fine' },
      { text: "It's been rough.", standing: 5, next: 'concern.response_honest' },
      { text: 'Just need more work.', next: 'concern.response_work' },
    ],
  },
  'concern.response_honest': {
    text: "I know, kid. This job takes pieces of you. Just make sure there's something left when you're done.",
    options: [
      { text: "I'm fine.", next: 'concern.response_fine' },
      { text: "It's been rough.", standing: 5, next: 'concern.response_honest' },
      { text: 'Just need more work.', next: 'concern.response_work' },
    ],
  },
  'concern.response_work': {
    text: "[sighs] Work won't fix what's wrong. But sure, board's got jobs.",
    options: [
      { text: "I'm fine.", next: 'concern.response_fine' },
      { text: "It's been rough.", standing: 5, next: 'concern.response_honest' },
      { text: 'Just need more work.', next: 'concern.response_work' },
    ],
  },
  'stack.1': {
    text: "Tier 6. They'll be offering you a cortical stack now. That's the big one, kid.",
    next: 'stack.1b',
  },
  'stack.1b': {
    text: "[long pause] You ever wonder who wakes up after that surgery? 'Cause it might not be you.",
    options: [
      { text: "I'll still be me.", if: { minHumanity: 60 }, standing: 10, next: 'stack.3' },
      { text: "I don't have a choice. I need the edge.", standing: 5, next: 'stack.4' },
      {
        text: "It's just tech. Augments don't change who I am.",
        if: { maxHumanity: 59 },
        standing: -5,
        next: 'stack.5',
      },
      {
        text: 'Did someone you know get one?',
        check: { uses: 'EMP', difficulty: 5, fail: 'stack.7' },
        next: 'stack.6',
      },
    ],
  },
  'stack.3': { text: "[long look] That's what my daughter said.", next: 'stack.3b' },
  'stack.3b': {
    text: '[pause] Ming. She was Tier 8. Best courier I ever saw, me included. Got the cortical stack, thought she could handle it.',
    next: 'stack.8',
  },
  'stack.4': { text: "There's always a choice. Just not always good ones.", next: 'stack.4b' },
  'stack.4b': {
    text: "[sighs] You're going to do it anyway, aren't you? Just... try to stay you. The Shadow will whisper. Don't listen.",
  },
  'stack.5': { text: "[turns away] Yeah. That's what they all say.", next: 'stack.5b' },
  'stack.5b': { text: '[quiet] Good luck, kid.', standing: -5 },
  'stack.6': { text: '[surprised you picked up on it] Yeah. My daughter. Ming.', next: 'stack.6b' },
  'stack.6b': {
    text: '[exhales] She was better than me. Tier 8, incredible ratings, corpo clients fighting for her contracts. Cortical stack seemed like the next step. Natural progression.',
    next: 'stack.8',
  },
  'stack.7': { text: "Just... be careful. That's all I'm saying." },
  'stack.8': {
    text: 'The surgery went fine. She integrated the stack, created her Shadow. For a while, it worked. Two of her, running simultaneous contracts, doubling income.',
    next: 'stack.8b',
  },
  'stack.8b': {
    text: '[voice cracks] Then the divergence started.',
    options: [
      { text: '[Stay silent, let him continue]', next: 'stack.10' },
      { text: 'What happened?', next: 'stack.10' },
      { text: 'Divergence can be managed with therapy.', standing: -10, next: 'stack.11' },
    ],
  },
  'stack.10': {
    text: 'She started fighting herself. Prime Ming wanted to slow down, reconnect with family. Shadow Ming wanted optimization, efficiency, more chrome. The Shadow won.',
    next: 'stack.10b',
  },
  'stack.10b': {
    text: "[long pause] I visit her sometimes. The body's still alive, working contracts, ratings perfect. But she's... not there anymore. Just the Shadow, optimized, perfect, empty.",
    standing: 20,
    flags: ['KNOWS_CHEN_DAUGHTER_FATE'],
  },
  'stack.11': { text: "[anger] You think we didn't try therapy? Meditation? Neural balancing?", next: 'stack.11b' },
  'stack.11b': { text: "[bitter] She's gone, kid. The tech won. It always wins." },
  'memory.1': {
    text: '[hesitant] Kid, I... got a favor to ask. Off the books.',
    options: [
      { text: 'Anything you need.', standing: 5, next: 'memory.3' },
      { text: 'Depends what it is.', next: 'memory.3' },
    ],
  },
  'memory.3': {
    text: "There's a place in the Interstitial. A memorial garden. Off-grid, hidden. It's where I go to remember Ming. The real Ming.",
    next: 'memory.4',
  },
  'memory.4': {
    text: "[holds out a small package] Her favorite flowers. Synth-orchids that bloom in the dark. I can't make the trip anymore—my knee, the route's gotten dangerous.",
    next: 'memory.5',
  },
  'memory.5': {
    text: 'Would you take them there for me? No pay, no rating. Just... a favor for an old man.',
    options: [
      { text: "I'll do it.", standing: 10, next: 'memory.accept', start: 'MEMORY_RUN' },
      { text: "I can't right now. Too many contracts.", next: 'memory.decline' },
    ],
  },
  'memory.accept': {
    text: '[grateful] Thank you, kid. Means more than you know. Take a couple of runs out by the Interstitial first, learn the edges. Then come and get the last of the directions.',
  },
  'memory.decline': { text: "[nods, understanding] I get it. The job comes first. If you change your mind, I'll be here." },
  'hollow.1': {
    text: "[sees you enter, hollow-eyed, efficient, emotionless] You're still running packages. That's good. That's... something.",
    next: 'hollow.2',
  },
  'hollow.2': { text: "[can't meet your eyes] I couldn't save her. I couldn't save you either.", next: 'hollow.3' },
  'hollow.3': { text: '[turns away]' },
  'report.1': {
    text: '[looks up from the terminal, then at the clock] Package arrived. So did you. That is two out of two.',
    finish: 'FIRST_RUN',
    next: 'report.2',
  },
  'report.2': {
    text: "There's a doctor who gets half our medical runs. Tanaka. Gray clinic, good hands, too many questions. Go and see her before you need to.",
    next: 'report.3',
  },
  'report.3': {
    text: "And there's another one your age working the Night Market route. Fast. Loud. Name's Jin. They think it's their route. You might want to discuss that.",
    next: 'hub',
  },
  'race.1': {
    text: '[puts down the coffee] Night Market says two couriers came through like the street was on fire. Then only one.',
    options: [
      { text: 'Jin crashed. I got them out of there.', if: { flags: ['JIN_ALLY'] }, next: 'race.helped' },
      { text: 'Jin crashed. I had a delivery.', if: { flags: ['JIN_NEUTRAL'] }, next: 'race.left' },
      { text: 'Jin talks less now.', if: { flags: ['JIN_ENEMY'] }, next: 'race.mocked' },
    ],
  },
  'race.helped': {
    text: "[long look, then something close to a smile] You stopped. In a race. [pushes a chip across the desk] That's the contract money. The rest of it you can't put on a chip.",
    standing: 10,
    finish: 'FRESH_MEAT',
    next: 'hub',
  },
  'race.left': {
    text: "[nods slowly] That's the job. Nobody will say you did wrong. [pushes a chip across the desk] Here. Nobody will say you did right, either.",
    finish: 'FRESH_MEAT',
    next: 'hub',
  },
  'race.mocked': {
    text: "[doesn't smile] You know who was at my desk when Jin limped in? Me. [pushes a chip across the desk] You earned the money. Don't mistake it for anything else.",
    standing: -5,
    finish: 'FRESH_MEAT',
    next: 'hub',
  },
  'garden.1': {
    text: "[draws a line on the back of a delivery slip] Service door behind the old pump station. Forty steps down. After that there's no map. You'll know it when it gets quiet.",
    next: 'garden.2',
  },
  'garden.2': {
    text: '[Forty steps down, the city stops. No signal, no adverts, no Algorithm. The tunnel forks where no tunnel should.]',
    options: [
      {
        text: '[Follow the wet footprints on the left]',
        check: { uses: 'OBSERVATION', difficulty: 5, fail: 'garden.lost' },
        next: 'garden.found',
      },
      {
        text: '[Stand still and listen for which way feels like grief]',
        check: { uses: 'EMP', difficulty: 5, fail: 'garden.lost' },
        next: 'garden.found',
      },
      {
        text: '[Move quietly and trust your feet]',
        check: { uses: 'STEALTH', difficulty: 5, fail: 'garden.lost' },
        next: 'garden.found',
      },
    ],
  },
  'garden.lost': {
    text: '[An hour of wrong turns. A petal comes loose, and then another. When you find the place at last, it is because an old woman with a lantern takes pity on you.]',
    next: 'garden.place',
  },
  'garden.found': {
    text: '[You come out under a ceiling so high it has weather. You did not take one wrong turn.]',
    next: 'garden.place',
  },
  'garden.place': {
    text: '[Hundreds of small lights, each with a name. MING WEI, COURIER. Someone has kept the glass clean. In the dark, the synth-orchids open.]',
    options: [
      { text: '[Leave the flowers, and say her name]', humanity: 5, next: 'garden.name' },
      { text: '[Leave the flowers, and go]', next: 'garden.go' },
    ],
  },
  'garden.name': {
    text: '[It is a strange thing to say aloud down here. It does not echo. It just stays.]',
    next: 'garden.back',
  },
  'garden.go': { text: '[You set them down straight. That seems important.]', next: 'garden.back' },
  'garden.back': {
    text: "[Chen looks at your boots, at the grey dust on them, and does not ask] ...They opened? [turns to the terminal for a while] Good. That's good, kid. Thank you.",
    finish: 'MEMORY_RUN',
  },
  'work': {
    text: [
      {
        text: 'Always. Starter runs pay little and kill slowly. Do ten of those before you look at anything marked covert.',
        if: { maxTier: 2 },
      },
      {
        text: "Board's got the real ones now. Read who's paying before you read what they pay. A faction contract is never one contract.",
        if: { minTier: 3, maxTier: 5 },
      },
      {
        text: "Anything I've got, you're overqualified for. That should worry you more than it does.",
        if: { minTier: 6 },
      },
    ],
    next: 'hub',
  },
  'advice': {
    text: [
      {
        text: "First hundred runs are the hardest. After that, it's routine until it kills you.",
        if: { maxTier: 2 },
      },
      {
        text: 'Mind the cargo more than the clock. Broken glass pays nothing, and people remember who broke it.',
        if: { maxTier: 3 },
      },
      {
        text: "You're making a name for yourself. Names get heard by the wrong people too.",
        if: { minTier: 3, maxTier: 5 },
      },
      {
        text: 'I was Tier 7. Thought I was invincible. [taps knee] Turns out you can be both wrong and lucky.',
        if: { minTier: 6, maxTier: 8 },
      },
      { text: 'You made it. Few do. Hope it was worth the price.', if: { minTier: 9 } },
      {
        text: "Every upgrade, you lose a little. Make sure it's worth it. The Algorithm will tell you efficiency is everything. Don't believe it.",
        if: { maxHumanity: 79 },
      },
    ],
    next: 'hub',
  },
  'past.little': { text: 'Nothing to tell. I move packages, same as you. I just do it sitting down.', next: 'hub' },
  'past.some': {
    text: '[rubs knee] I ran premium routes once. Tier 7. Then a corpo extraction went wrong, and my knee went with it. Dispatch was hiring. End of story.',
    next: 'hub',
  },
  'past.all': {
    text: "[turns the terminal off, which he never does] They wanted me to replace the leg. All of it, hip down. Said I'd be back in a month, faster than before. I looked at the brochure for a long time. Then I took the desk.",
    standing: 5,
    next: 'hub',
  },
  'past.ming': {
    text: '[his hand stops over the keys] Where did you hear that name. [quiet] No. Never mind. Sit down.',
    next: 'stack.3b',
  },
  'rumors': {
    text: [
      { text: "Old Stripe has no sons. Never did. Don't ask." },
      {
        text: "The Quiet Crate opens for friends of the Shadow Circuit and nobody else. I didn't tell you that.",
      },
      { text: 'Shops talk down their prices if you talk back. Once a day, mind. They have pride.' },
      {
        text: 'Someone called the Collector is working the streets again. If you see a very polite man in a good coat, walk the other way.',
        if: { minTier: 2 },
      },
      {
        text: 'The Union and OmniDeliver are at it again. War pays, if you pick a side. War also picks you.',
        if: { minTier: 2 },
      },
    ],
    next: 'hub',
  },
  'rumors.ghost': {
    text: '[checks the door] There are couriers who stopped. No rating, no tracking, nothing. Most people call them dead. Some of us say Ghost Network, and we say it quietly.',
    flags: ['KNOWS_GHOST_NETWORK'],
    next: 'hub',
  },
};

export const chen: Person = {
  code: 'CHEN',
  name: 'Dispatcher Chen',
  role: 'Dispatcher, The Hollows Station',
  about: 'Hands out the work and counts who comes back. Calls everyone kid.',
  stages: [
    { from: -100, name: 'Disappointed' },
    { from: 0, name: 'Stranger' },
    { from: 21, name: 'Acquaintance' },
    { from: 51, name: 'Trusted' },
    { from: 81, name: 'Like family' },
  ],
  perk: { standing: 51, text: 'Chen puts you first in line: 5% more pay for every delivery' },
  scenes: [
    { id: 'first', start: 'first.1', priority: 100, once: true },
    { id: 'report', start: 'report.1', when: { story: { FIRST_RUN: 'ready' } }, priority: 90 },
    { id: 'race', start: 'race.1', when: { story: { FRESH_MEAT: 'ready' } }, priority: 90 },
    { id: 'garden', start: 'garden.1', when: { story: { MEMORY_RUN: 'ready' } }, priority: 90 },
    { id: 'hollow', start: 'hollow.1', when: { maxHumanity: 0 }, priority: 80, once: true },
    { id: 'stack', start: 'stack.1', when: { minTier: 6, minStanding: 21 }, priority: 60, once: true },
    {
      id: 'memory',
      start: 'memory.1',
      when: { minTier: 4, minStanding: 60, flags: ['KNOWS_CHEN_DAUGHTER_FATE'] },
      priority: 50,
      once: true,
    },
    { id: 'concern', start: 'concern.1', when: { maxHumanity: 59 }, priority: 20, once: true },
    { id: 'greet', start: 'greet', priority: 0 },
  ],
  nodes,
};
