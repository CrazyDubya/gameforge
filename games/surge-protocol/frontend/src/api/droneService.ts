/** Drone Service - API layer for drones and their errands */

import { api } from './client';
import type { DealNote } from './contractService';

export interface Drone {
  id: string;
  model: string;
  modelName: string;
  name: string;
  /** What it does while it follows you */
  help: string;
  condition: number;
  following: boolean;
  errand: { name: string; backAt: string; back: boolean } | null;
  /** In good enough shape for an errand */
  canFly: boolean;
  repairPrice: number;
  salePrice: number;
}

export interface Errand {
  code: string;
  name: string;
  about: string;
  /** Model codes that can fly it */
  models: string[];
  hours: number;
  credits: number;
  xp: number;
  standing: Array<{ faction: { id: string; name: string }; change: number }>;
  /** Chance of trouble in percent */
  risk: number;
  /** Already flown today */
  gone: boolean;
}

export interface DroneModel {
  code: string;
  name: string;
  about: string;
  help: string;
  price: number;
  /** Why you cannot buy it */
  problem: string | null;
}

export interface Hangar {
  credits: number;
  slots: number;
  /** In a mission or fight: the drone that follows cannot change */
  onTheJob: boolean;
  /** The risk it adds to errands, in percent; already part of theirs */
  weather: { name: string; risk: number };
  drones: Drone[];
  errands: Errand[];
  models: DroneModel[];
}

export interface HangarResult {
  note: DealNote;
  overview: Hangar;
}

export type DroneAction = 'follow' | 'stay' | 'repair' | 'sell' | 'recall' | 'collect';

export const droneService = {
  get: () => api.get<Hangar>('/drones'),
  buy: (model: string) => api.post<HangarResult>('/drones/buy', { model }),
  rename: (id: string, name: string) => api.patch<HangarResult>(`/drones/${id}`, { name }),
  send: (id: string, errand: string) => api.post<HangarResult>(`/drones/${id}/send`, { errand }),
  act: (id: string, action: DroneAction) => api.post<HangarResult>(`/drones/${id}/${action}`),
};
