/**
 * Statements for moving credits and items, to put in a batch with the change
 * they belong to. A guard is a SQL condition that must hold for them to count.
 */

import { nanoid } from 'nanoid';

export interface Guard {
  sql: string;
  params: Array<string | number>;
}

export type TransactionType = 'DELIVERY_PAYMENT' | 'MISSION_REWARD' | 'PURCHASE' | 'SALE' | 'MEDICAL' | 'DEBT_PAYMENT' | 'BLACK_MARKET' | 'LOAN' | 'CONTRACT' | 'REPAIR' | 'DRONE';

/** Write a line in the character's ledger. Put it after the balance changed. */
export function ledgerStatement(
  db: D1Database,
  entry: { characterId: string; type: TransactionType; change: number; description: string; missionId?: string },
  guard?: Guard
): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO financial_transactions
         (id, character_id, transaction_type, amount, is_income, balance_after, description, related_mission_id)
       SELECT ?, ?, ?, ?, ?, (SELECT primary_currency_balance FROM character_finances WHERE character_id = ?), ?, ?
       WHERE ${guard?.sql ?? '1'}`
    )
    .bind(
      nanoid(), entry.characterId, entry.type, Math.abs(entry.change), entry.change > 0 ? 1 : 0,
      entry.characterId, entry.description, entry.missionId ?? null, ...(guard?.params ?? [])
    );
}

/**
 * Change the balance and write it in the ledger. The caller checks that there
 * is enough. Borrowed money does not count as earned.
 */
export function moneyStatements(
  db: D1Database,
  entry: { characterId: string; type: TransactionType; change: number; description: string },
  guard: Guard
): D1PreparedStatement[] {
  const { characterId, change } = entry;
  if (change === 0) return [];
  const earned = entry.type === 'LOAN' ? 0 : Math.max(change, 0);
  return [
    db
      .prepare(
        `INSERT INTO character_finances (id, character_id, primary_currency_balance, total_earned_career, total_spent_career)
         SELECT ?, ?, ?, ?, ? WHERE ${guard.sql}
         ON CONFLICT(character_id) DO UPDATE SET
           primary_currency_balance = primary_currency_balance + excluded.primary_currency_balance,
           total_earned_career = total_earned_career + excluded.total_earned_career,
           total_spent_career = total_spent_career + excluded.total_spent_career,
           updated_at = datetime('now')`
      )
      .bind(nanoid(), characterId, change, earned, Math.max(-change, 0), ...guard.params),
    ledgerStatement(db, entry, guard),
  ];
}

/**
 * Put items in the inventory: on a stack that has room for all of them, or else
 * as a new one. The two statements must stay next to each other in the batch.
 */
export function giveItemStatements(
  db: D1Database,
  item: { characterId: string; itemId: string; quantity: number; from: string; fromId: string },
  guard: Guard
): D1PreparedStatement[] {
  return [
    db
      .prepare(
        `UPDATE character_inventory SET quantity = quantity + ?
         WHERE id = (
           SELECT ci.id FROM character_inventory ci JOIN item_definitions i ON i.id = ci.item_definition_id
           WHERE ci.character_id = ? AND ci.item_definition_id = ? AND ci.equipped_slot IS NULL
             AND ci.quantity + ? <= i.max_stack_size
           LIMIT 1) AND ${guard.sql}`
      )
      .bind(item.quantity, item.characterId, item.itemId, item.quantity, ...guard.params),
    db
      .prepare(
        `INSERT INTO character_inventory (id, character_id, item_definition_id, quantity, acquired_from, acquired_from_id)
         SELECT ?, ?, ?, ?, ?, ? WHERE changes() = 0 AND ${guard.sql}`
      )
      .bind(nanoid(), item.characterId, item.itemId, item.quantity, item.from, item.fromId, ...guard.params),
  ];
}
