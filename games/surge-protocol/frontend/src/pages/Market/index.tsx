/**
 * Market Page - Shops, selling gear, loans, and the ledger
 */

import { useState } from 'preact/hooks';
import { Link, useRoute } from 'wouter-preact';
import { Badge, Button, Card, Skeleton } from '@components/ui';
import { useMarket, useNow } from '@/hooks';
import type { Ledger, Market as MarketData, OwnedItem, Shop, ShopItem, StockItem } from '@/api/economyService';
import { formatAgo, formatDuration } from '@/utils/time';
import { Loans } from './Loans';
import styles from './Market.module.css';

const TABS = [
  { id: 'shops', href: '/market', label: 'Shops' },
  { id: 'sell', href: '/market/sell', label: 'Sell' },
  { id: 'loans', href: '/market/loans', label: 'Loans' },
  { id: 'ledger', href: '/market/ledger', label: 'Ledger' },
];

const yen = (n: number) => `¥${n.toLocaleString()}`;
const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

export function Market() {
  const [, params] = useRoute('/market/:tab?');
  const tab = TABS.find((t) => t.id === params?.tab)?.id ?? 'shops';
  const { market, ledger, error, isBusy, load, buy, sell, haggle, loadOlder } = useMarket();

  if (!market || !ledger) {
    return error ? (
      <Card variant="outlined" padding="lg">
        <p class={styles.error}>{error}</p>
        <Button onClick={load}>Try again</Button>
      </Card>
    ) : (
      <Skeleton variant="card" height="400px" />
    );
  }

  return (
    <div class={styles.page}>
      <header class={styles.header}>
        <div>
          <h1 class={styles.title}>Market</h1>
          <p class={styles.muted}>Prices depend on who you know and how well you argue.</p>
        </div>
        <div class={styles.balance}>
          <span class={styles.muted}>Your credits</span>
          <strong>{yen(market.credits)}</strong>
        </div>
      </header>

      <nav class={styles.tabs} aria-label="Market sections">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            class={`${styles.tab} ${t.id === tab ? styles.selected : ''}`}
            aria-current={t.id === tab ? 'page' : undefined}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === 'shops' && <Shops market={market} busy={isBusy} onBuy={buy} onHaggle={haggle} />}
      {tab === 'sell' && <Sell market={market} busy={isBusy} onSell={sell} />}
      {tab === 'loans' && <Loans onChange={load} />}
      {tab === 'ledger' && <LedgerView ledger={ledger} busy={isBusy} onOlder={loadOlder} />}
    </div>
  );
}

// =============================================================================
// ITEMS
// =============================================================================

const RARITY_VARIANTS: Record<string, 'default' | 'success' | 'info' | 'humanity'> = {
  UNCOMMON: 'success',
  RARE: 'info',
  EPIC: 'humanity',
};

/** What an item does, in one line. */
function describe(item: ShopItem): string {
  const { weapon } = item;
  if (weapon) {
    const accuracy = weapon.accuracy ? `, ${signed(weapon.accuracy)} to hit` : '';
    return `${2 + weapon.damage}–${12 + weapon.damage} damage${accuracy}, ${weapon.range ? `range ${weapon.range}` : 'up close'}`;
  }
  if (item.armor) return `${item.armor} armor${item.evasionPenalty ? `, −${item.evasionPenalty} evasion` : ''}`;
  if (item.healing) return `Heals ${item.healing}`;
  return item.type.toLowerCase();
}

function ItemText({ item, note }: { item: ShopItem; note?: string }) {
  const variant = RARITY_VARIANTS[item.rarity];
  return (
    <div class={styles.itemText}>
      <div class={styles.itemName}>
        <strong>{item.name}</strong>
        {variant && <Badge size="xs" variant={variant}>{item.rarity.toLowerCase()}</Badge>}
        {item.isIllegal && <Badge size="xs" variant="danger">illegal</Badge>}
      </div>
      <p class={styles.effect}>{describe(item)}</p>
      <p class={styles.muted}>{item.description}</p>
      {note && <p class={styles.muted}>{note}</p>}
    </div>
  );
}

interface QuantityProps {
  value: number;
  max: number;
  name: string;
  onChange: (value: number) => void;
}

function Quantity({ value, max, name, onChange }: QuantityProps) {
  if (max <= 1) return null;
  return (
    <div class={styles.quantity} role="group" aria-label={`How many ${name}`}>
      <button type="button" disabled={value <= 1} aria-label="One less" onClick={() => onChange(value - 1)}>−</button>
      <span aria-live="polite">{value}</span>
      <button type="button" disabled={value >= max} aria-label="One more" onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

// =============================================================================
// SHOPS
// =============================================================================

interface ShopsProps {
  market: MarketData;
  busy: boolean;
  onBuy: (shop: Shop, item: StockItem, quantity: number) => void;
  onHaggle: (shop: Shop) => void;
}

function Shops({ market, busy, onBuy, onHaggle }: ShopsProps) {
  const [shopId, setShopId] = useState<string | null>(null);
  const now = useNow(30_000);
  const shop = market.shops.find((s) => s.id === shopId) ?? market.shops.find((s) => !s.lockReason) ?? market.shops[0];
  if (!shop) return <p class={styles.muted}>Every shop is closed.</p>;

  return (
    <div class={styles.content}>
      <div class={styles.shopList} role="group" aria-label="Shops">
        {market.shops.map((s) => (
          <button
            key={s.id}
            type="button"
            class={`${styles.shopButton} ${s.id === shop.id ? styles.selected : ''} ${s.lockReason ? styles.locked : ''}`}
            aria-pressed={s.id === shop.id}
            onClick={() => setShopId(s.id)}
          >
            <strong>{s.name}</strong>
            <span class={styles.muted}>{s.lockReason ?? s.district}</span>
          </button>
        ))}
      </div>

      <Card variant="outlined" padding="md">
        <h2 class={styles.shopName}>{shop.name}</h2>
        <p class={styles.muted}>{shop.description}</p>
        {shop.keeper && (
          <p class={styles.muted}>
            <strong class={styles.keeper}>{shop.keeper}</strong> {shop.keeperNote}
          </p>
        )}
        {shop.faction && (
          <p class={styles.muted}>
            Owned by <Link href={`/factions/${shop.faction.id}`} class={styles.link}>{shop.faction.name}</Link>.{' '}
            {describeStanding(shop)}
          </p>
        )}

        {shop.lockReason ? (
          <p class={styles.lockNotice}>{shop.lockReason}.</p>
        ) : (
          <>
            <Haggle shop={shop} busy={busy} onHaggle={onHaggle} />
            <ul class={styles.items}>
              {shop.stock.map((item) => (
                <StockRow key={`${shop.id}-${item.id}`} shop={shop} item={item} market={market} busy={busy} onBuy={onBuy} />
              ))}
            </ul>
            <p class={styles.muted}>New stock in {formatDuration(Date.parse(market.restocksAt) - now)}.</p>
          </>
        )}
      </Card>
    </div>
  );
}

function describeStanding({ standingChange }: Shop): string {
  const percent = Math.round(Math.abs(standingChange) * 100);
  if (standingChange < 0) return `Your standing gets you ${percent}% off.`;
  if (standingChange > 0) return `They do not like you, so you pay ${percent}% more.`;
  return 'Friends of theirs pay less.';
}

function Haggle({ shop, busy, onHaggle }: { shop: Shop; busy: boolean; onHaggle: (shop: Shop) => void }) {
  const { change, chance } = shop.haggle;
  const percent = Math.round(Math.abs(change ?? 0) * 100);
  return (
    <div class={styles.haggle}>
      {change === null ? (
        <>
          <span class={styles.muted}>One try a day, using Streetwise. It counts for buying and selling here.</span>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => onHaggle(shop)}>
            Haggle ({chance}%)
          </Button>
        </>
      ) : (
        <span class={change < 0 ? styles.good : change > 0 ? styles.bad : styles.muted}>
          {change < 0
            ? `You haggled: ${percent}% better prices until the shop restocks.`
            : change > 0
              ? `Your haggling caused offence: ${percent}% worse prices until the shop restocks.`
              : 'You haggled and got nowhere. Try again after the shop restocks.'}
        </span>
      )}
    </div>
  );
}

interface StockRowProps {
  shop: Shop;
  item: StockItem;
  market: MarketData;
  busy: boolean;
  onBuy: ShopsProps['onBuy'];
}

function StockRow({ shop, item, market, busy, onBuy }: StockRowProps) {
  const [wanted, setWanted] = useState(1);
  const affordable = Math.floor(market.credits / item.price);
  const max = Math.min(item.maxStack, item.left ?? item.maxStack, affordable);
  const quantity = Math.max(1, Math.min(wanted, max));

  const problem =
    market.tier < item.requiredTier ? `Needs Tier ${item.requiredTier}`
    : item.left === 0 ? 'Sold out'
    : affordable < 1 ? 'Too expensive'
    : null;

  const worn = item.slot ? market.equipped[item.slot] : undefined;
  const notes = [
    worn && (worn.id === item.id ? 'You are wearing one.' : `You have ${worn.name}: ${describe(worn)}.`),
    item.left ? `${item.left} left for you today.` : null,
  ].filter(Boolean);

  return (
    <li class={styles.item}>
      <ItemText item={item} note={notes.join(' ')} />
      <div class={styles.trade}>
        <span class={styles.price}>{yen(item.price)}</span>
        <Quantity value={quantity} max={problem ? 0 : max} name={item.name} onChange={setWanted} />
        <Button
          size="sm"
          disabled={busy || problem !== null}
          aria-label={problem ? `${item.name}: ${problem}` : `Buy ${quantity} ${item.name} for ${yen(item.price * quantity)}`}
          onClick={() => onBuy(shop, item, quantity)}
        >
          {problem ?? (quantity > 1 ? `Buy for ${yen(item.price * quantity)}` : 'Buy')}
        </Button>
      </div>
    </li>
  );
}

// =============================================================================
// SELL
// =============================================================================

interface SellProps {
  market: MarketData;
  busy: boolean;
  onSell: (shop: Shop, item: OwnedItem, quantity: number) => void;
}

function Sell({ market, busy, onSell }: SellProps) {
  return (
    <Card variant="outlined" padding="md">
      <p class={styles.muted}>
        The best offer comes first. To sell something you are wearing,{' '}
        <Link href="/inventory" class={styles.link}>take it off</Link> first.
      </p>
      {market.owned.length === 0 ? (
        <p class={styles.lockNotice}>You have nothing to sell.</p>
      ) : (
        <ul class={styles.items}>
          {market.owned.map((item) => (
            <SellRow key={item.inventoryId} item={item} shops={market.shops} busy={busy} onSell={onSell} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function SellRow({ item, shops, busy, onSell }: { item: OwnedItem; shops: Shop[]; busy: boolean; onSell: SellProps['onSell'] }) {
  const [wanted, setWanted] = useState(1);
  const quantity = Math.min(wanted, item.quantity);
  const offers = shops
    .filter((shop) => shop.offers[item.inventoryId])
    .sort((a, b) => b.offers[item.inventoryId] - a.offers[item.inventoryId]);

  return (
    <li class={styles.item}>
      <ItemText item={item} note={item.quantity > 1 ? `You have ${item.quantity}.` : undefined} />
      <div class={styles.trade}>
        <Quantity value={quantity} max={item.quantity} name={item.name} onChange={setWanted} />
        {offers.length === 0 && <span class={styles.muted}>Nobody you can reach buys this.</span>}
        {offers.map((shop, i) => (
          <Button
            key={shop.id}
            size="sm"
            variant={i === 0 ? 'primary' : 'secondary'}
            disabled={busy}
            aria-label={`Sell ${quantity} ${item.name} to ${shop.name} for ${yen(shop.offers[item.inventoryId] * quantity)}`}
            onClick={() => onSell(shop, item, quantity)}
          >
            {shop.name} {yen(shop.offers[item.inventoryId] * quantity)}
          </Button>
        ))}
      </div>
    </li>
  );
}

// =============================================================================
// LEDGER
// =============================================================================

const ENTRY_LABELS: Record<string, string> = {
  DELIVERY_PAYMENT: 'Delivery',
  MISSION_REWARD: 'Reward',
  PURCHASE: 'Bought',
  SALE: 'Sold',
  MEDICAL: 'Medical',
  BLACK_MARKET: 'Black market',
  DEBT_PAYMENT: 'Debt',
  LOAN: 'Loan',
  REPAIR: 'Repairs',
  DRONE: 'Drone errand',
  CONTRACT: 'Contract',
};

function LedgerView({ ledger, busy, onOlder }: { ledger: Ledger; busy: boolean; onOlder: () => void }) {
  const now = useNow(30_000);
  const { entries, totals } = ledger;
  if (entries.length === 0) {
    return (
      <Card variant="outlined" padding="md">
        <p class={styles.muted}>No credits in or out yet.</p>
      </Card>
    );
  }
  return (
    <Card variant="outlined" padding="md">
      <p class={styles.muted}>
        <span class={styles.good}>{yen(totals.earned)}</span> in, <span class={styles.bad}>{yen(totals.spent)}</span> out.
      </p>
      <ul class={styles.ledger}>
        {entries.map((entry) => (
          <li key={entry.id}>
            <div class={styles.entryText}>
              <span>{entry.description ?? ENTRY_LABELS[entry.type]}</span>
              <span class={styles.muted}>
                {[ENTRY_LABELS[entry.type] ?? entry.type, entry.place, formatAgo(entry.occurredAt, now)].filter(Boolean).join(' · ')}
              </span>
            </div>
            <div class={styles.entryAmount}>
              <span class={entry.change < 0 ? styles.bad : styles.good}>
                {entry.change < 0 ? '−' : '+'}{yen(Math.abs(entry.change))}
              </span>
              <span class={styles.muted}>{yen(entry.balance)}</span>
            </div>
          </li>
        ))}
      </ul>
      {entries.length < totals.entries && (
        <Button size="sm" variant="secondary" disabled={busy} onClick={onOlder}>
          Show older
        </Button>
      )}
    </Card>
  );
}
