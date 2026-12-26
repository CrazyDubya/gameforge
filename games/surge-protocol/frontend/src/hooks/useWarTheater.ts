/**
 * useWarTheater - Faction wars, kept up to date
 *
 * The state comes from the API. The WebSocket only says that a war changed;
 * without it the page still refreshes, less often.
 */

import { useCallback, useEffect, useRef } from 'preact/hooks';
import { signal } from '@preact/signals';
import { factionService, type OperationType } from '@/api/factionService';
import { activeCharacterId } from '@/stores/authStore';
import { toast } from '@/stores/uiStore';
import { lastOperation, theater, theaterError } from '@/stores/warTheaterStore';
import { refreshCharacter } from './useCharacterData';
import { useWebSocket } from './useWebSocket';

const REFRESH_LIVE = 300_000;
const REFRESH_OFFLINE = 30_000;
/** Busy wars send many updates; reload at most this often */
const MIN_RELOAD_GAP = 3_000;

const isBusy = signal(false);

function getFeedUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/war-theater`;
}

export function useWarTheater() {
  const characterId = activeCharacterId.value;
  const reloadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!characterId) return;
    try {
      const data = await factionService.getTheater();
      if (activeCharacterId.value !== characterId) return; // switched meanwhile
      theater.value = data;
      theaterError.value = null;
    } catch (err) {
      theaterError.value = err instanceof Error ? err.message : 'Failed to load the wars';
    }
  }, [characterId]);

  const { isConnected } = useWebSocket({
    url: getFeedUrl(),
    maxReconnectAttempts: 10,
    reconnectDelay: 2000,
    onMessage: (message) => {
      const { type, payload } = message as { type?: string; payload?: { characterId?: string } };
      // Our own operations reload the page themselves
      if (type !== 'WAR_UPDATE' || payload?.characterId === characterId || reloadTimer.current) return;
      reloadTimer.current = setTimeout(() => {
        reloadTimer.current = null;
        load();
      }, MIN_RELOAD_GAP);
    },
  });

  useEffect(() => {
    load();
    return () => {
      if (reloadTimer.current) clearTimeout(reloadTimer.current);
      reloadTimer.current = null;
    };
  }, [load]);

  useEffect(() => {
    const timer = setInterval(load, isConnected ? REFRESH_LIVE : REFRESH_OFFLINE);
    return () => clearInterval(timer);
  }, [load, isConnected]);

  const runOperation = useCallback(
    async (warId: string, type: OperationType, objectiveId?: string) => {
      if (isBusy.value || !characterId) return;
      isBusy.value = true;
      try {
        lastOperation.value = await factionService.runOperation(warId, type, objectiveId);
        await refreshCharacter(characterId);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'The operation could not start');
      } finally {
        await load();
        isBusy.value = false;
      }
    },
    [characterId, load]
  );

  return { isConnected, isBusy: isBusy.value, refresh: load, runOperation };
}

export default useWarTheater;
