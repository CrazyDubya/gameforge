/** useDeals - Contracts and loans, and what you can do with them */

import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { contractService, type Deals, type DealNote } from '@/api/contractService';
import { activeCharacterId } from '@/stores/authStore';
import { dealError, deals, loadDeals, setDeals } from '@/stores/dealStore';
import { setAvailableMissions } from '@/stores/missionStore';
import { toast } from '@/stores/uiStore';
import { refreshCharacter } from './useCharacterData';

export function useDeals() {
  const characterId = activeCharacterId.value;
  const [isBusy, setBusy] = useState(false);
  const [, setLocation] = useLocation();

  useEffect(() => {
    loadDeals();
  }, [characterId]);

  const run = async <T>(request: () => Promise<T>, done: (result: T) => void | Promise<void>) => {
    if (isBusy || !characterId) return;
    setBusy(true);
    try {
      await done(await request());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That did not work');
      await loadDeals();
    }
    setBusy(false);
  };

  const change = (request: () => Promise<{ note: DealNote; overview: Deals }>) =>
    run(request, async ({ note, overview }) => {
      setDeals(characterId!, overview);
      setAvailableMissions([]); // The board shows pay and warnings from contracts, so load it again
      (note.good ? toast.success : toast.warning)(note.text);
      await refreshCharacter(characterId!);
    });

  return {
    deals: deals.value,
    error: dealError.value,
    isBusy,
    load: loadDeals,
    sign: (code: string) => change(() => contractService.sign(code)),
    quit: (code: string) => change(() => contractService.quit(code)),
    borrow: (lender: string, amount: number) => change(() => contractService.borrow(lender, amount)),
    pay: (loanId: string, amount: number) => change(() => contractService.pay(loanId, amount)),
    ask: (loanId: string) => change(() => contractService.ask(loanId)),
    face: (loanId: string) => run(() => contractService.face(loanId), () => setLocation('/combat')),
  };
}

export type DealsState = ReturnType<typeof useDeals>;
