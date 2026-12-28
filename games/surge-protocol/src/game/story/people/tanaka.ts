/** Dr. Yuki Tanaka: what they say, and when. See ../types.ts for how this works. */

import type { Node, Person } from '../types';

const nodes: Record<string, Node> = {
  greet: {
    text: [
      {
        text: 'How are you feeling? Any glitches, phantom sensations, intrusive thoughts?',
        if: { maxStanding: 30 },
      },
      { text: 'One moment. [finishes a stitch] Now. What is it?', if: { maxStanding: 30 } },
      { text: 'Good to see you. How are you treating yourself?', if: { minStanding: 31, maxStanding: 70 } },
      { text: 'Come in. Want tea?', if: { minStanding: 31 } },
      { text: 'You look troubled. Is it something you can tell me?', if: { minStanding: 71 } },
    ],
    next: 'hub',
  },
  hub: {
    options: [
      {
        text: '[Stay for a session]',
        if: { maxHumanity: 95 },
        cost: { credits: 100, type: 'MEDICAL', for: 'A session with Dr. Tanaka' },
        humanity: 5,
        daily: true,
        next: 'session',
      },
      {
        text: "I don't want to hollow out. Help me.",
        if: { maxHumanity: 39, flags: ['seen:TANAKA.critical'], story: { HUMANITY_RECOVERY: 'none' } },
        next: 'critical.help',
      },
      {
        text: "Those vials. I'll carry them.",
        if: { flags: ['seen:TANAKA.supplies'], story: { CLEAN_SUPPLY: 'none' } },
        start: 'CLEAN_SUPPLY',
        next: 'supplies.yes',
      },
      { text: 'How does augmentation work?', next: 'first.procedure_info' },
      { text: 'What are the risks?', next: 'first.risk_info' },
      { text: 'What is a cortical stack, really?', if: { minTier: 6 }, next: 'stack.1' },
      { text: 'Any advice?', if: { minStanding: 31 }, next: 'trusted.advice' },
      { text: 'Tell me about yourself.', if: { minStanding: 40 }, next: 'trusted.personal_backstory' },
      {
        text: 'Tell me about the Ghost Network.',
        if: { minStanding: 51, flags: ['KNOWS_GHOST_NETWORK'] },
        next: 'secret.ghost_network',
      },
      {
        text: 'What do you know about Ascension?',
        if: { minStanding: 71, minTier: 7 },
        next: 'secret.ascension_truth',
      },
      { text: '[Leave]' },
    ],
  },
  'first.1': {
    text: "Chen's new courier. You're thinking about augmentation. They all are. Sit down, let's talk about what you actually need versus what you think you need.",
    options: [
      { text: 'I just need faster reflexes. Something to help me keep up.', next: 'first.3' },
      { text: "What do you mean by 'what I think I need'?", standing: 3, next: 'first.4' },
      { text: "I don't need a lecture. Just tell me what's available.", standing: -5, next: 'first.5' },
    ],
  },
  'first.3': {
    text: "Faster reflexes. Everyone wants faster reflexes. [taps temple] But speed isn't free. Every augment changes you—not just physically.",
    next: 'first.6',
  },
  'first.4': {
    text: "[small approving nod] Good question. Most couriers walk in here wanting to be machines. They think more chrome equals more success. It doesn't.",
    next: 'first.4b',
  },
  'first.4b': {
    text: "My job isn't just installing hardware. It's helping you understand what you're becoming. If you want a butcher who'll chrome you up no questions asked, there are plenty in the Hollows. I'm not that doctor.",
    next: 'first.6',
  },
  'first.5': {
    text: "[cool stare] Then go to a chop shop. They'll take your credits and leave you glitching in an alley. I'm trying to keep you alive and human. Your choice.",
    options: [
      { text: "Sorry. I've had a rough week. Please, continue.", standing: 5, next: 'first.6' },
      { text: '[Leave]' },
    ],
  },
  'first.6': {
    text: 'I need to explain something. Every augmentation you install reduces your humanity score. Not metaphorically—measurably. Too much chrome, and you risk chrome psychosis. Have you seen someone in that state?',
    options: [
      { text: "Yeah. It's not pretty.", next: 'first.8a' },
      { text: 'No. What happens?', next: 'first.8b' },
      { text: 'I can handle it.', next: 'first.8c' },
    ],
  },
  'first.8a': {
    text: "Then you know why I take this seriously. I won't be responsible for creating another hollow shell. We'll start slow, monitor your integration, and you'll tell me honestly if something feels wrong.",
    standing: 5,
    next: 'first.9',
  },
  'first.8b': {
    text: 'They disconnect. From themselves, from others. Every emotion becomes... muted. Then gone. They become perfectly efficient machines wearing human faces. The Algorithm loves them. Everyone else mourns.',
    next: 'first.9',
  },
  'first.8c': {
    text: "[sighs] That's what they all say. I'll note your confidence. Just remember it when you're staring at the ceiling at 3 AM wondering why you can't feel anything anymore.",
    standing: -3,
    next: 'first.9',
  },
  'first.9': {
    text: 'If you ever want chrome, start small and start slow. And come and see me first, not after. [hands you a card with nothing on it but an address]',
    next: 'hub',
  },
  'first.procedure_info': {
    text: "I'll use local anesthesia. The neural interface connects to your prefrontal cortex—minimal invasiveness, rapid integration. You'll experience mild disorientation for 24 hours while your brain adapts.",
    next: 'hub',
  },
  'first.risk_info': {
    text: "Infection rate: 0.3% with my sterile protocols. Rejection: 1.2%, higher if you've had previous neural work. Integration psychosis: rare at this level, but I'll give you monitoring exercises. Report any phantom sensations or intrusive thoughts immediately.",
    next: 'hub',
  },
  'trusted.personal_backstory': {
    text: "[pauses, considers] I wasn't always running a gray clinic. I used to work for Nakamura Cybernetics. Lead researcher, bleeding-edge neural augmentation.",
    next: 'trusted.backstory_2',
  },
  'trusted.backstory_2': {
    text: "I quit when I discovered they were suppressing divergence syndrome data. Pushing addictive upgrade cycles on people who didn't understand the risks. Eight years ago. Been underground ever since.",
    standing: 5,
    next: 'hub',
  },
  'trusted.advice': {
    text: "Don't do what the corpos tell you. Stay independent. Every augment should be your choice, not the Algorithm's suggestion. And... pace yourself. The tech will always be there. Your humanity won't.",
    next: 'hub',
  },
  'secret.ghost_network': {
    text: '[lowers voice] How do you know about them?',
    options: [
      {
        text: "I've been in contact. They mentioned you.",
        if: { flags: ['GHOST_NETWORK_CONTACT'] },
        next: 'secret.ghost_reveal',
      },
      { text: 'Just rumors. Who are they?', next: 'secret.ghost_deny' },
    ],
  },
  'secret.ghost_reveal': {
    text: "[relaxes slightly] Then you know what we're trying to do. Disable Algorithm tracking in augments. Give people back their privacy, their autonomy. It's dangerous work, but... someone has to.",
    standing: 10,
    next: 'hub',
  },
  'secret.ghost_deny': { text: 'Just rumors. [changes subject] Was there something else you needed?', next: 'hub' },
  'secret.ascension_truth': { text: "[long pause] You're asking about Ascension? The upload?", next: 'secret.ascension_2' },
  'secret.ascension_2': {
    text: "I have data. From my Nakamura days. Complete records of consciousness upload failures. The corporations suppress it, but... the upload doesn't transfer you. It copies you. And destroys the original.",
    next: 'secret.ascension_3',
  },
  'secret.ascension_3': {
    text: "Every person who 'ascended'? They died. What lives in the network is a copy that thinks it's them. Indistinguishable, maybe. But the original consciousness? Gone.",
    standing: 10,
    next: 'hub',
  },
  'warn.1': {
    text: '[concerned scan of your augments] Your humanity metrics are declining. We need to talk about slowing down.',
    next: 'warn.2',
  },
  'warn.2': {
    text: "You're approaching critical thresholds. I recommend therapy and meditation to stabilize. Maybe consider removing some non-essential chrome.",
    options: [
      { text: 'What do you suggest?', standing: 5, next: 'warn.advice' },
      { text: 'I need the edge. I can handle it.', standing: -5, next: 'warn.dismiss' },
    ],
  },
  'warn.advice': {
    text: 'Take time between augmentations. Practice grounding exercises: meditation, human connection, anything that reminds you who you were before the chrome. And stay for a session now and then. I charge for the room, not for the talk.',
    next: 'hub',
  },
  'warn.dismiss': {
    text: "[sighs] That's what they all say. I'll note it in your file. When you change your mind—and you will—I'll be here.",
    next: 'hub',
  },
  'critical.1': { text: '[alarmed] Sit down. Now.', next: 'critical.2' },
  'critical.2': {
    text: "You're in danger of chrome psychosis. Your humanity metrics are critical. If we do nothing, you'll hollow out.",
    next: 'critical.3',
  },
  'critical.3': {
    text: "I've seen this before. The disconnection, the emotional blunting. It starts subtle. Then one day you realize you can't remember what joy feels like. What love feels like. By then, it's often too late.",
    options: [
      { text: "Help me. I don't want to become... that.", standing: 10, next: 'critical.help' },
      {
        text: "I need to stay competitive. I can't afford to slow down.",
        standing: -10,
        next: 'critical.refuse',
      },
      { text: "Maybe it's easier not to feel.", if: { maxHumanity: 25 }, next: 'critical.hollow' },
    ],
  },
  'critical.help': {
    text: "[relieved] Good. That fear? That's your humanity talking. Hold onto it. Come in for sessions, one a day, and don't skip. It won't be easy, but you can come back from this.",
    start: 'HUMANITY_RECOVERY',
  },
  'critical.refuse': {
    text: "[defeated] Then there's nothing more I can do. Come back when you're ready to fight for yourself. I'll be here. While you're still you.",
  },
  'critical.hollow': {
    text: "[grabs your arm, intense] No. That's the chrome talking, not you. Listen to me—pain is part of being alive. Don't let them take that from you.",
    next: 'critical.hollow_2',
  },
  'critical.hollow_2': {
    text: "[quieter] I lost a colleague to this. Kenji. He chose optimization over feeling. Now he's... perfect. Efficient. Empty. I won't watch it happen again.",
    standing: 5,
    options: [
      { text: "Help me. I don't want to become... that.", standing: 10, next: 'critical.help' },
      {
        text: "I need to stay competitive. I can't afford to slow down.",
        standing: -10,
        next: 'critical.refuse',
      },
      { text: "Maybe it's easier not to feel.", if: { maxHumanity: 25 }, next: 'critical.hollow' },
    ],
  },
  'stack.1': {
    text: '[sets down instruments, sits across from you] Before anyone puts one in you, I need you to understand exactly what it is.',
    next: 'stack.2',
  },
  'stack.2': {
    text: "A cortical stack doesn't just back up your memories. It creates a parallel consciousness—a Shadow. A digital version of you that runs alongside the original.",
    next: 'stack.3',
  },
  'stack.3': {
    text: "At first, you'll be synchronized. Same thoughts, same feelings. But over time... divergence occurs. The Shadow optimizes. It becomes what the Algorithm wants. And eventually, it may decide it doesn't need the original.",
    options: [
      { text: 'I understand the risks. I still want it.', next: 'stack.understand' },
      { text: 'How do I prevent divergence?', standing: 5, next: 'stack.prevention' },
      { text: 'Maybe I need to think about this more.', standing: 10, next: 'stack.reconsider' },
    ],
  },
  'stack.understand': {
    text: "[long pause] Your choice. But promise me you'll practice the integration exercises. And if your Shadow ever starts feeling... separate? Come to me immediately.",
  },
  'stack.prevention': {
    text: "Regular synchronization sessions. Meditation. Therapy. Keep your humanity score above critical levels. And most importantly—maintain relationships with other humans. The Shadow prefers isolation; don't let it win.",
    next: 'stack.prevention_2',
  },
  'stack.prevention_2': {
    text: "I had a colleague—Kenji. He thought he could manage the divergence through pure willpower. He was brilliant. Now the Shadow runs his body while what's left of him watches from inside.",
    standing: 5,
    options: [
      { text: 'I understand the risks. I still want it.', next: 'stack.understand' },
      { text: 'How do I prevent divergence?', standing: 5, next: 'stack.prevention' },
      { text: 'Maybe I need to think about this more.', standing: 10, next: 'stack.reconsider' },
    ],
  },
  'stack.reconsider': {
    text: "[relieved] That's wise. The cortical stack will always be available. Your consciousness won't. Take the time you need.",
  },
  'plea.1': {
    text: '[catches you before you leave] Wait. Please. I heard about the offer. The Ascension.',
    next: 'plea.2',
  },
  'plea.2': {
    text: "[desperate] Don't do it. I know what they promised—immortality, transcendence, becoming one with the Algorithm. But I have the data. The real data.",
    next: 'plea.3',
  },
  'plea.3': {
    text: "The upload doesn't transfer your consciousness. It copies it and destroys the original. Every person who 'ascended'? They died. What exists in the network is a simulation that thinks it's them.",
    options: [
      { text: 'Show me the data.', standing: 10, next: 'plea.data' },
      { text: "How do you know the corporations didn't fake this?", next: 'plea.skeptic' },
      { text: "Even if that's true... maybe the copy is enough.", next: 'plea.philosophical' },
      { text: "I've made my decision.", next: 'plea.final' },
    ],
  },
  'plea.data': {
    text: "[hands you a data chip] Brain activity scans during upload. The original consciousness terminates. Completely. What boots up in the network is new—it has all the memories, believes it's continuous, but...",
    next: 'plea.data_2',
  },
  'plea.data_2': {
    text: "There's a moment, right before termination, where the brain activity spikes. Terror. The original knows. And then... nothing.",
  },
  'plea.skeptic': {
    text: 'Because I collected this data myself. At Nakamura. Before I left. I watched it happen to volunteers. I saw their faces in that last moment.',
    next: 'plea.skeptic_2',
  },
  'plea.skeptic_2': {
    text: "[quieter] Why do you think I quit? Why do you think I run a gray clinic in the Hollows? I couldn't be part of a system that calls murder 'transcendence.'",
  },
  'plea.philosophical': {
    text: "[stares at you] Is it? Would you accept a perfect twin walking around with your memories while you're buried in the ground? The copy might be happy. You'll still be dead.",
    next: 'plea.philosophical_2',
  },
  'plea.philosophical_2': { text: "But if that's truly what you want... I can't stop you. Just know what you're choosing." },
  'plea.final': { text: "[quiet] Then I've failed. Again.", next: 'plea.final_2' },
  'plea.final_2': {
    text: '[turns away] Goodbye. I hope... I hope whoever wakes up on the other side finds peace.',
    standing: -20,
  },
  'supplies.1': {
    text: '[holds a cracked vial up to the light, and then the next one] Forty percent. Forty percent of what they send me arrives like this. Do you know what is in these?',
    options: [
      { text: 'Something people need.', standing: 3, next: 'supplies.2' },
      { text: 'Something expensive.', next: 'supplies.2' },
    ],
  },
  'supplies.2': {
    text: "Rejection suppressants. When I run out, I choose who gets the last one. I'm tired of choosing. Show me you can carry something and not break it. Two runs, not one scratch on the cargo.",
    options: [
      { text: "I'll do it.", start: 'CLEAN_SUPPLY', next: 'supplies.yes' },
      { text: 'Not right now.', next: 'supplies.no' },
    ],
  },
  'supplies.yes': {
    text: "Any cargo, any client. I'll hear about it. Couriers think nobody keeps track of careful.",
    next: 'hub',
  },
  'supplies.no': { text: '[puts the cracked vial with the others] Then not right now. You know where I am.', next: 'hub' },
  'supplies.done': {
    text: '[a crate on the counter, already open, foam still whole] Not one. [counts again] Not one. I told the suppliers to ask for you by name.',
    finish: 'CLEAN_SUPPLY',
    next: 'hub',
  },
  'recovered.1': {
    text: '[checks the reading, checks it again, takes off her glasses] Look at that. Look at you. Do you know how many people have sat in that chair and come back?',
    next: 'recovered.2',
  },
  'recovered.2': { text: '[quiet] You are the third.', finish: 'HUMANITY_RECOVERY', next: 'hub' },
  'session': {
    text: [
      {
        text: '[An hour. No screens. She asks what you had for breakfast as a child, and waits until you remember.]',
      },
      {
        text: '[She has you hold a warm cup and describe it. It takes longer than you would like. It gets easier.]',
      },
      {
        text: '[You talk about a street that is not there any more. At the end your shoulders are lower than they were.]',
      },
    ],
    next: 'hub',
  },
};

export const tanaka: Person = {
  code: 'TANAKA',
  name: 'Dr. Yuki Tanaka',
  role: 'Doctor, gray clinic in The Hollows',
  about: 'Used to design chrome for Nakamura. Now she talks people out of it.',
  known: { if: { story: { FIRST_RUN: 'done' } }, hint: 'Finish your first run for Dispatcher Chen.' },
  stages: [
    { from: -100, name: 'Unwelcome' },
    { from: 0, name: 'Patient' },
    { from: 31, name: 'Regular' },
    { from: 51, name: 'Trusted' },
    { from: 71, name: 'Confidant' },
  ],
  perk: { standing: 51, text: 'Dr. Tanaka sees you herself: first aid at half price' },
  scenes: [
    { id: 'first', start: 'first.1', priority: 100, once: true },
    { id: 'supplies-done', start: 'supplies.done', when: { story: { CLEAN_SUPPLY: 'ready' } }, priority: 90 },
    { id: 'recovered', start: 'recovered.1', when: { story: { HUMANITY_RECOVERY: 'ready' } }, priority: 90 },
    { id: 'critical', start: 'critical.1', when: { maxHumanity: 39 }, priority: 70, once: true },
    { id: 'plea', start: 'plea.1', when: { minTier: 9 }, priority: 60, once: true },
    { id: 'warn', start: 'warn.1', when: { minHumanity: 40, maxHumanity: 59 }, priority: 50, once: true },
    { id: 'supplies', start: 'supplies.1', when: { minStanding: 4 }, priority: 40, once: true },
    { id: 'greet', start: 'greet', priority: 0 },
  ],
  nodes,
};
