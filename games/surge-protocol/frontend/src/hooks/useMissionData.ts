/**
 * useMissionData - Hook for loading mission data into stores
 *
 * Fetches available missions and the active mission, and runs mission actions.
 */

import { useEffect, useCallback } from 'preact/hooks';
import { signal } from '@preact/signals';
import { useLocation } from 'wouter-preact';
import { missionService, ApiError } from '@/api';
import type { MissionActionRequest } from '@/api';
import {
  availableMissions,
  activeMission,
  boardWeather,
  lastStepResult,
  lastPayout,
  setAvailableMissions,
  setActiveMission,
  setLoadingMissions,
  setLoadingActive,
  setMissionError,
  isLoadingMissions,
  isLoadingActive,
  missionError,
  type MissionCheckpoint,
} from '@/stores/missionStore';
import { activeCharacterId } from '@/stores/authStore';
import { toast } from '@/stores/uiStore';
import { refreshCharacter } from './useCharacterData';

/** True while an action is being sent, so a double click cannot send two. */
const isBusy = signal(false);

/** The request that attempts a step. */
function toAction(step: MissionCheckpoint): MissionActionRequest {
  const parameters = step.data ?? {};
  switch (step.type) {
    case 'REACH_LOCATION':
      return { actionType: 'MOVE', parameters };
    case 'WAIT':
      return { actionType: 'WAIT', parameters: { reason: 'OBSERVE', ...parameters } };
    default:
      return {
        actionType: step.type as MissionActionRequest['actionType'],
        targetId: typeof parameters.target === 'string' ? parameters.target : undefined,
        parameters,
      };
  }
}

/** Reload the active mission. Also closes an overdue one and reports it. */
export async function loadActiveMission(characterId: string): Promise<void> {
  setLoadingActive(true);
  try {
    const { mission, expired } = await missionService.getActive();
    setActiveMission(mission);
    if (expired) {
      toast.warning('You ran out of time. The mission failed and your rating dropped.');
      await refreshCharacter(characterId);
    }
  } catch (err) {
    console.error('Failed to load active mission:', err);
  } finally {
    setLoadingActive(false);
  }
}

export function useMissionData() {
  const characterId = activeCharacterId.value;
  const [, navigate] = useLocation();

  const loadAvailable = useCallback(async () => {
    if (!characterId) return;
    setLoadingMissions(true);
    setMissionError(null);
    try {
      const { missions, weather } = await missionService.getAvailable();
      setAvailableMissions(missions);
      boardWeather.value = weather;
    } catch (err) {
      setMissionError(err instanceof Error ? err.message : 'Failed to load missions');
    } finally {
      setLoadingMissions(false);
    }
  }, [characterId]);

  const loadActive = useCallback(async () => {
    if (characterId) await loadActiveMission(characterId);
  }, [characterId]);

  /** Active first: loading it closes an overdue mission and reports that once. */
  const loadAll = useCallback(async () => {
    await loadActive();
    await loadAvailable();
  }, [loadAvailable, loadActive]);

  /** Run one request at a time and report its failure. */
  const run = useCallback(
    async <T>(action: () => Promise<T>, failure: string): Promise<T | null> => {
      if (isBusy.value) return null;
      isBusy.value = true;
      try {
        return await action();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : failure);
        // The server's view of the mission differs from ours: reload it
        if (
          err instanceof ApiError &&
          ['TIME_EXPIRED', 'MISSION_NOT_ACTIVE', 'MISSION_ACTIVE', 'JOB_GONE', 'JOB_TAKEN'].includes(err.code)
        ) {
          await loadAll();
          if (characterId) await refreshCharacter(characterId);
        }
        return null;
      } finally {
        isBusy.value = false;
      }
    },
    [characterId, loadAll]
  );

  const acceptMission = useCallback(
    async (missionId: string) => {
      const accepted = await run(() => missionService.accept(missionId), 'Failed to accept mission');
      if (!accepted) return false;
      lastPayout.value = null;
      setActiveMission(accepted.mission);
      toast.success(accepted.message);
      return true;
    },
    [run]
  );

  /** Attempt a step of the active mission. */
  const attemptStep = useCallback(
    async (step: MissionCheckpoint) => {
      const mission = activeMission.value;
      if (!mission) return;
      const response = await run(
        () => missionService.action(mission.instance.id, toAction(step)),
        'Action failed'
      );
      if (!response) return;
      if (response.result.outcome === 'FIGHT') {
        lastStepResult.value = null;
        navigate('/combat');
        return;
      }
      setActiveMission({
        ...mission,
        checkpoints: response.checkpoints,
        cargoCondition: response.cargoCondition,
      });
      lastStepResult.value = { step: step.name, ...response.result };
    },
    [run, navigate]
  );

  const completeMission = useCallback(async () => {
    const mission = activeMission.value;
    if (!mission || !characterId) return;
    const response = await run(
      () => missionService.complete(mission.instance.id, { outcome: 'SUCCESS' }),
      'Failed to complete mission'
    );
    if (!response) return;
    setActiveMission(null);
    lastPayout.value = { title: mission.definition.title, deals: response.deals, ...response.rewards };
    await Promise.all([refreshCharacter(characterId), loadAvailable()]);
  }, [characterId, run, loadAvailable]);

  const abandonMission = useCallback(async () => {
    const mission = activeMission.value;
    if (!mission || !characterId) return;
    const response = await run(
      () => missionService.abandon(mission.instance.id),
      'Failed to abandon mission'
    );
    if (!response) return;
    setActiveMission(null);
    toast.warning(response.message);
    await Promise.all([refreshCharacter(characterId), loadAvailable()]);
  }, [characterId, run, loadAvailable]);

  // Auto-load on mount if character is selected
  useEffect(() => {
    if (characterId && availableMissions.value.length === 0) {
      loadAll();
    }
  }, [characterId, loadAll]);

  // Pay and odds change with the weather: load again when it turns
  const until = boardWeather.value?.until;
  useEffect(() => {
    if (!until) return;
    const timer = setTimeout(loadAvailable, Math.max(0, Date.parse(until) - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [until, loadAvailable]);

  return {
    isLoading: isLoadingMissions.value || isLoadingActive.value,
    isBusy: isBusy.value,
    error: missionError.value,
    refresh: loadAll,
    loadActive,
    acceptMission,
    attemptStep,
    completeMission,
    abandonMission,
  };
}

export default useMissionData;
