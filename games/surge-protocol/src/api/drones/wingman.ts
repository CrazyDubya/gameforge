/** The drone that follows the courier, for missions and fights. */

import type { Guard } from '../../db/money';
import { findModel, type DroneModel } from '../../game/drones';

export interface Wingman {
  id: string;
  name: string;
  model: DroneModel;
}

export async function getWingman(db: D1Database, characterId: string): Promise<Wingman | null> {
  const row = await db
    .prepare('SELECT id, name, model FROM courier_drones WHERE character_id = ? AND following = 1 AND condition > 0')
    .bind(characterId)
    .first<{ id: string; name: string; model: string }>();
  const model = row && findModel(row.model);
  return model ? { id: row.id, name: row.name, model } : null;
}

export const wearStatement = (db: D1Database, droneId: string, damage: number, guard?: Guard) =>
  db
    .prepare(`UPDATE courier_drones SET condition = MAX(0, condition - ?) WHERE id = ? AND ${guard?.sql ?? '1'}`)
    .bind(damage, droneId, ...(guard?.params ?? []));
