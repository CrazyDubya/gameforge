/**
 * useMarket - Shops, trades and the ledger of the active character
 *
 * The server sets every price. A trade sends the price the player saw, and the
 * server refuses it if the price changed since.
 */

import { useCallback, useEffect, useState } from 'preact/hooks';
import { economyService, type Ledger, type Market, type OwnedItem, type Shop, type StockItem } from '@/api/economyService';
import { loadAchievements } from '@/stores/achievementStore';
import { activeCharacterId } from '@/stores/authStore';
import { toast } from '@/stores/uiStore';
import { loadFinances } from './useCharacterData';

const count = (quantity: number, name: string) => (quantity > 1 ? `${quantity}× ${name}` : name);

export function useMarket() {
  const characterId = activeCharacterId.value;
  const [market, setMarket] = useState<Market | null>(null);
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [shops, entries] = await Promise.all([economyService.getMarket(), economyService.getLedger()]);
      setMarket(shops);
      setLedger(entries);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load the market');
    }
  }, []);

  useEffect(() => {
    setMarket(null);
    setLedger(null);
    if (characterId) load();
  }, [characterId, load]);

  /** Run one request at a time, then show what the server has. */
  const run = async (request: () => Promise<void>) => {
    if (isBusy) return;
    setBusy(true);
    try {
      await request();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'That did not work');
    }
    await load();
    setBusy(false);
  };

  const buy = (shop: Shop, item: StockItem, quantity: number) =>
    run(async () => {
      const { total } = await economyService.buy(shop.id, { itemId: item.id, quantity, unitPrice: item.price });
      toast.success(`Bought ${count(quantity, item.name)} for ¥${total.toLocaleString()}`);
      if (characterId) await Promise.all([loadFinances(characterId), loadAchievements()]);
    });

  const sell = (shop: Shop, item: OwnedItem, quantity: number) =>
    run(async () => {
      const { total } = await economyService.sell(shop.id, {
        inventoryId: item.inventoryId,
        quantity,
        unitPrice: shop.offers[item.inventoryId],
      });
      toast.success(`Sold ${count(quantity, item.name)} for ¥${total.toLocaleString()}`);
      if (characterId) await Promise.all([loadFinances(characterId), loadAchievements()]);
    });

  const haggle = (shop: Shop) =>
    run(async () => {
      const { change } = await economyService.haggle(shop.id);
      const percent = Math.round(Math.abs(change) * 100);
      if (change < 0) toast.success(`${shop.keeper ?? 'They'} gave in: ${percent}% better prices today`);
      else if (change > 0) toast.error(`${shop.keeper ?? 'They'} took offence: ${percent}% worse prices today`);
      else toast.info(`${shop.keeper ?? 'They'} did not move. Try again tomorrow.`);
      await loadAchievements();
    });

  const loadOlder = async () => {
    if (!ledger || isBusy) return;
    setBusy(true);
    try {
      const older = await economyService.getLedger(ledger.entries.length);
      setLedger({ totals: older.totals, entries: [...ledger.entries, ...older.entries] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load the ledger');
    }
    setBusy(false);
  };

  return { market, ledger, error, isBusy, load, buy, sell, haggle, loadOlder };
}
