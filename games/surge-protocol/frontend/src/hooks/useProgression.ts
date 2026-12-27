/** useProgression - Tier, points, skills, attributes and tracks of the active character */

import { useCallback, useEffect, useState } from 'preact/hooks';
import { progressionService, type Progression } from '@/api/progressionService';
import { activeCharacterId } from '@/stores/authStore';
import { toast } from '@/stores/uiStore';
import { refreshCharacter } from './useCharacterData';

export function useProgression() {
  const characterId = activeCharacterId.value;
  const [progression, setProgression] = useState<Progression | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setProgression(await progressionService.get());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your training');
    }
  }, []);

  useEffect(() => {
    setProgression(null);
    if (characterId) load();
  }, [characterId, load]);

  const run = async (request: () => Promise<Progression>, done: string) => {
    if (isBusy) return;
    setBusy(true);
    try {
      setProgression(await request());
      toast.success(done);
      if (characterId) await refreshCharacter(characterId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That did not work');
      await load();
    }
    setBusy(false);
  };

  return {
    progression,
    error,
    isBusy,
    load,
    trainSkill: (code: string, name: string) => run(() => progressionService.trainSkill(code), `${name} went up`),
    trainAttribute: (code: string, name: string) => run(() => progressionService.trainAttribute(code), `${name} went up`),
    chooseTrack: (id: string, name: string) => run(() => progressionService.chooseTrack(id), `Your track is ${name}`),
    chooseSpecialization: (id: string, name: string) =>
      run(() => progressionService.chooseSpecialization(id), `Your specialization is ${name}`),
  };
}

export type ProgressionState = ReturnType<typeof useProgression>;
