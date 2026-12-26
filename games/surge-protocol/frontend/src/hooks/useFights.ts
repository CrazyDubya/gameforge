/**
 * useFights - The character's fight, street fights on offer and first aid
 *
 * The server owns the fight: every request returns its whole state.
 */

import { useCallback, useEffect, useState } from 'preact/hooks';
import { combatService, type Fight, type FightAction, type FightOverview } from '@/api/combatService';
import { activeCharacterId } from '@/stores/authStore';
import { toast } from '@/stores/uiStore';
import { refreshCharacter } from './useCharacterData';
import { loadActiveMission } from './useMissionData';

export function useFights() {
  const characterId = activeCharacterId.value;
  const [overview, setOverview] = useState<FightOverview | null>(null);
  /** The open fight, or the one that just ended until its result is closed */
  const [fight, setFight] = useState<Fight | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await combatService.getOverview();
      setOverview(data);
      setFight(data.active);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load fights');
    }
  }, []);

  useEffect(() => {
    setOverview(null);
    setFight(null);
    if (characterId) load();
  }, [characterId, load]);

  /** Run one request at a time. After a failure, show what the server has. */
  const run = useCallback(
    async (request: () => Promise<void>) => {
      if (isBusy) return;
      setBusy(true);
      try {
        await request();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'That did not work');
        await load();
      } finally {
        setBusy(false);
      }
    },
    [isBusy, load]
  );

  const start = (encounterId: string) =>
    run(async () => setFight((await combatService.start(encounterId)).fight));

  const act = (action: FightAction) =>
    run(async () => {
      if (!fight) return;
      const next = (await combatService.turn(fight.id, action)).fight;
      setFight(next);
      if (!next.outcome || !characterId) return;
      await Promise.all([refreshCharacter(characterId), next.isMission && loadActiveMission(characterId)]);
    });

  const patchUp = () =>
    run(async () => {
      const { price } = await combatService.patchUp();
      toast.success(price ? `Patched up for ¥${price}` : 'Patched up for free');
      await load();
      if (characterId) await refreshCharacter(characterId);
    });

  return { overview, fight, error, isBusy, load, start, act, patchUp };
}
