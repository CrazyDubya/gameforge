/** useRecord - What your courier did in the last days */

import { useCallback, useEffect, useState } from 'preact/hooks';
import { recordService, type CourierRecord, type RecordDays } from '@/api/recordService';
import { activeCharacterId } from '@/stores/authStore';

export function useRecord(days: RecordDays) {
  const characterId = activeCharacterId.value;
  const [record, setRecord] = useState<CourierRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true; // a slow answer must not replace a newer one
    setError(null);
    recordService.get(days).then(
      (data) => current && setRecord(data),
      (err) => current && setError(err instanceof Error ? err.message : 'Failed to load your record')
    );
    return () => {
      current = false;
    };
  }, [characterId, days, attempt]);

  return { record, error, load: useCallback(() => setAttempt((n) => n + 1), []) };
}
