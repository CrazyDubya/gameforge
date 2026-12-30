/**
 * Hooks - Custom hooks for data fetching and state management
 */

export { useCharacterData } from './useCharacterData';
export { useMissionData } from './useMissionData';
export { useInventoryData } from './useInventoryData';

// WebSocket hooks for real-time features
export { useWebSocket } from './useWebSocket';
export type { WebSocketOptions, WebSocketHook, WebSocketState } from './useWebSocket';

export { useWorldClock } from './useWorldClock';
export { useFights } from './useFights';
export { useAchievements, useRankings } from './useAchievements';
export { useConversation, type Said } from './useConversation';
export { useDeals, type DealsState } from './useDeals';
export { useDrones, type DronesState } from './useDrones';
export { useMarket } from './useMarket';
export { useProgression, type ProgressionState } from './useProgression';

export { useWarTheater } from './useWarTheater';
export { useNow } from './useNow';
export { useSettings } from './useSettings';
export { useBalance } from './useBalance';
export { useRecord } from './useRecord';
