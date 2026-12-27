/** useAchievements - Claim rewards, choose a title and see the rankings */

import { useEffect, useState } from 'preact/hooks';
import { achievementService, type Achievement, type Achievements, type RankingBoard } from '@/api/achievementService';
import { achievementError, achievements, loadAchievements, setAchievements } from '@/stores/achievementStore';
import { activeCharacterId } from '@/stores/authStore';
import { toast } from '@/stores/uiStore';
import { refreshCharacter } from './useCharacterData';

export function useAchievements() {
  const characterId = activeCharacterId.value;
  const [isBusy, setBusy] = useState(false);

  useEffect(() => {
    loadAchievements();
  }, [characterId]);

  const run = async (request: () => Promise<Achievements>, done: string) => {
    if (isBusy || !characterId) return;
    setBusy(true);
    try {
      const data = await request();
      toast.success(done);
      setAchievements(characterId, data);
      await refreshCharacter(characterId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That did not work');
      await loadAchievements();
    }
    setBusy(false);
  };

  return {
    state: achievements.value,
    error: achievementError.value,
    isBusy,
    load: loadAchievements,
    claim: (a: Achievement) =>
      run(
        () => achievementService.claim(a.code),
        `${a.name}: ${[a.xp && `+${a.xp} XP`, a.credits && `+¥${a.credits.toLocaleString()}`].filter(Boolean).join(', ')}`
      ),
    setTitle: (a: Achievement | null) =>
      run(() => achievementService.setTitle(a?.code ?? null), a ? `You are now known as ${a.title}` : 'Title removed'),
  };
}

export function useRankings() {
  const characterId = activeCharacterId.value;
  const [boards, setBoards] = useState<RankingBoard[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setBoards((await achievementService.getRankings()).boards);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load the rankings');
    }
  };

  useEffect(() => {
    setBoards(null);
    if (characterId) load();
  }, [characterId]);

  return { boards, error, load };
}
