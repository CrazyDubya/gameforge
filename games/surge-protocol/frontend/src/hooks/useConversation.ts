/** useConversation - Talk with one person: what was said so far, and what you can answer */

import { useEffect, useRef, useState } from 'preact/hooks';
import { storyService, type Conversation, type StoryEvent, type TalkOption, type TalkResult } from '@/api/storyService';
import { activeCharacterId } from '@/stores/authStore';
import { setStories } from '@/stores/storyStore';
import { toast } from '@/stores/uiStore';
import { refreshCharacter } from './useCharacterData';

export type Said =
  | { by: 'them'; text: string }
  | { by: 'you'; text: string }
  | { by: 'game'; text: string; good: boolean };

const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

function describe(event: StoryEvent): Said {
  switch (event.type) {
    case 'STANDING':
      return { by: 'game', good: event.change > 0, text: `${signed(event.change)} standing with ${event.person}` };
    case 'STORY_STARTED':
      return { by: 'game', good: true, text: `New story: ${event.name}` };
    case 'STORY_DONE': {
      const reward = [event.xp && `+${event.xp} XP`, event.credits && `+¥${event.credits}`].filter(Boolean).join(', ');
      return { by: 'game', good: true, text: `Story finished: ${event.name}${reward && ` (${reward})`}` };
    }
    case 'STORY_FAILED':
      return { by: 'game', good: false, text: `Story lost: ${event.name}` };
    case 'HUMANITY':
      return { by: 'game', good: event.change > 0, text: `${signed(event.change)} humanity` };
    case 'PAID':
      return { by: 'game', good: false, text: `Paid ¥${event.credits.toLocaleString()}` };
  }
}

export function useConversation(person: string) {
  const characterId = activeCharacterId.value;
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [said, setSaid] = useState<Said[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  // Answers that arrive after the player moved to someone else are dropped
  const current = useRef('');
  current.current = `${characterId}/${person}`;

  const show = (result: TalkResult, before: Said[]) => {
    const { roll } = result;
    setConversation(result.conversation);
    setSaid([
      ...before,
      ...(roll
        ? [{ by: 'game' as const, good: roll.success, text: `${roll.name}: ${roll.total} against ${roll.difficulty}. ${roll.success ? 'It works.' : 'It does not work.'}` }]
        : []),
      ...result.conversation.lines.map((text) => ({ by: 'them' as const, text })),
      ...result.events.map(describe),
    ]);
    setError(null);
  };

  const talk = async () => {
    if (!characterId) return;
    const asked = current.current;
    setBusy(true);
    try {
      const result = await storyService.talk(person);
      if (current.current !== asked) return;
      show(result, []);
      setStories(characterId, result.overview);
      if (result.events.length > 0) await refreshCharacter(characterId);
    } catch (err) {
      if (current.current === asked) setError(err instanceof Error ? err.message : 'They are not answering');
    } finally {
      if (current.current === asked) setBusy(false);
    }
  };

  useEffect(() => {
    setConversation(null);
    setSaid([]);
    setError(null);
    talk();
  }, [characterId, person]);

  const say = async (option: TalkOption) => {
    if (isBusy || !conversation || !characterId) return;
    const asked = current.current;
    setBusy(true);
    try {
      const result = await storyService.say(person, conversation.turn, option.id);
      if (current.current !== asked) return;
      show(result, [...said, { by: 'you', text: option.text }]);
      setStories(characterId, result.overview);
      if (result.events.length > 0) await refreshCharacter(characterId);
    } catch (err) {
      if (current.current !== asked) return;
      toast.error(err instanceof Error ? err.message : 'That did not work');
      await talk(); // Shows where the conversation really stands
    } finally {
      if (current.current === asked) setBusy(false);
    }
  };

  return { conversation, said, error, isBusy, talk, say };
}
