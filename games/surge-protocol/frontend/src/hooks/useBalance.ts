/** useBalance - The balance report, for operators */

import { useCallback, useEffect, useState } from 'preact/hooks';
import { balanceService, type BalanceDays, type BalanceReport } from '@/api/balanceService';
import { settingsService } from '@/api/settingsService';

export function useBalance(days: BalanceDays) {
  const [report, setReport] = useState<BalanceReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true; // a slow answer must not replace a newer one
    setError(null);
    // Ask first: a refusal from the report itself looks like a login that ran out
    settingsService
      .get()
      .then(({ account }) => {
        if (!account.isOperator) throw new Error('This page is for the people who run the game.');
        return balanceService.get(days);
      })
      .then(
        (data) => current && setReport(data),
        (err) => current && setError(err instanceof Error ? err.message : 'Failed to load the report')
      );
    return () => {
      current = false;
    };
  }, [days, attempt]);

  return { report, error, load: useCallback(() => setAttempt((n) => n + 1), []) };
}
