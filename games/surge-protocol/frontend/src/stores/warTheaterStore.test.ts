import { beforeEach, describe, expect, it } from 'vitest';
import type { Theater, TheaterWar, WarObjective } from '@/api/factionService';
import {
  clearWarData,
  selectObjective,
  selectWar,
  selectedObjective,
  selectedWar,
  theater,
} from './warTheaterStore';

function objective(id: string, attackerPoints: number, defenderPoints: number, capturedBy: string | null = null) {
  return { id, targetPoints: 200, attackerPoints, defenderPoints, capturedBy } as WarObjective;
}

function war(id: string, mySide: string | null, objectives: WarObjective[] = []) {
  return { id, mySide, attacker: { id: 'a' }, defender: { id: 'd' }, objectives } as TheaterWar;
}

const setWars = (...wars: TheaterWar[]) => (theater.value = { wars } as Theater);

describe('warTheaterStore', () => {
  beforeEach(clearWarData);

  it('has nothing selected before it loads', () => {
    expect(selectedWar.value).toBeNull();
    expect(selectedObjective.value).toBeNull();
  });

  it('opens on a war the player has a side in', () => {
    setWars(war('w1', null), war('w2', 'a'));
    expect(selectedWar.value?.id).toBe('w2');
  });

  it('keeps the chosen war until it is gone', () => {
    setWars(war('w1', null), war('w2', 'a'));
    selectWar('w1');
    expect(selectedWar.value?.id).toBe('w1');
    setWars(war('w2', 'a'), war('w3', null));
    expect(selectedWar.value?.id).toBe('w2');
  });

  it('suggests the district the player\'s side is closest to taking', () => {
    const objectives = [objective('o1', 150, 0), objective('o2', 0, 100)];
    setWars(war('w1', 'a', objectives));
    expect(selectedObjective.value?.id).toBe('o1');
    setWars(war('w1', 'd', objectives));
    expect(selectedObjective.value?.id).toBe('o2');
  });

  it('moves on when the chosen district is taken', () => {
    setWars(war('w1', 'a', [objective('o1', 0, 0), objective('o2', 50, 0)]));
    selectObjective('o1');
    expect(selectedObjective.value?.id).toBe('o1');
    setWars(war('w1', 'a', [objective('o1', 200, 0, 'a'), objective('o2', 50, 0)]));
    expect(selectedObjective.value?.id).toBe('o2');
    setWars(war('w1', 'a', [objective('o1', 200, 0, 'a')]));
    expect(selectedObjective.value).toBeNull();
  });
});
