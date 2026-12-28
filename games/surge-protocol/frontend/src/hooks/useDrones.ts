/** useDrones - Your drones, and what you can do with them */

import { useEffect, useState } from 'preact/hooks';
import { droneService, type DroneAction, type HangarResult } from '@/api/droneService';
import { activeCharacterId } from '@/stores/authStore';
import { droneError, hangar, loadHangar, setHangar } from '@/stores/droneStore';
import { toast } from '@/stores/uiStore';
import { refreshCharacter } from './useCharacterData';

export function useDrones() {
  const characterId = activeCharacterId.value;
  const [isBusy, setBusy] = useState(false);

  // Load now, and again when the next drone is due
  const nextBack = hangar.value?.drones
    .flatMap((d) => (d.errand && !d.errand.back ? [Date.parse(d.errand.backAt)] : []))
    .sort((a, b) => a - b)[0];
  useEffect(() => {
    loadHangar();
  }, [characterId]);
  useEffect(() => {
    if (nextBack === undefined) return;
    const timer = setTimeout(loadHangar, Math.max(0, nextBack - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [nextBack]);

  const change = async (request: () => Promise<HangarResult>) => {
    if (isBusy || !characterId) return;
    setBusy(true);
    try {
      const { note, overview } = await request();
      setHangar(characterId, overview);
      (note.good ? toast.success : toast.warning)(note.text);
      await refreshCharacter(characterId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That did not work');
      await loadHangar();
    }
    setBusy(false);
  };

  return {
    hangar: hangar.value,
    error: droneError.value,
    isBusy,
    load: loadHangar,
    buy: (model: string) => change(() => droneService.buy(model)),
    rename: (id: string, name: string) => change(() => droneService.rename(id, name)),
    send: (id: string, errand: string) => change(() => droneService.send(id, errand)),
    act: (id: string, action: DroneAction) => change(() => droneService.act(id, action)),
  };
}

export type DronesState = ReturnType<typeof useDrones>;
