/**
 * Insider Buying Signal Detector
 *
 * Analyzes FMP insider trading data to detect significant insider purchases.
 * Cluster buying and C-suite purchases are weighted higher.
 */

import { FMPClient } from '../../lib/fmp-client.js';
import type { InsiderTransaction } from './types.js';

/** Signal shape matching shared/types.ts Signal */
export interface Signal {
  type: string;
  strength: number;
  description: string;
  date: string;
}

const fmpClient = new FMPClient();

const C_SUITE_TITLES = ['ceo', 'cfo', 'chief executive', 'chief financial'];

function isCsuite(typeOfOwner: string, reportingName: string): boolean {
  const combined = `${typeOfOwner} ${reportingName}`.toLowerCase();
  return C_SUITE_TITLES.some((t) => combined.includes(t));
}

export async function detectInsiderBuying(symbol: string): Promise<Signal | null> {
  const raw = (await fmpClient.getInsiderTrading(symbol)) as InsiderTransaction[];

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 90);

  const purchases = raw.filter(
    (tx) =>
      tx.transactionType === 'P-Purchase' &&
      new Date(tx.transactionDate) >= cutoff,
  );

  if (purchases.length === 0) return null;

  const hasCsuite = purchases.some((tx) => isCsuite(tx.typeOfOwner, tx.reportingName));

  const uniqueInsiders = new Set(purchases.map((tx) => tx.reportingName));
  const isCluster = uniqueInsiders.size >= 3;

  const totalAmount = purchases.reduce(
    (sum, tx) => sum + tx.securitiesTransacted * tx.price,
    0,
  );
  const isLarge = totalAmount > 500_000;

  let strength = 30; // base
  if (hasCsuite) strength += 20;
  if (isCluster) strength += 25;
  if (isLarge) strength += 25;
  strength = Math.min(strength, 100);

  const parts: string[] = [];
  parts.push(`${purchases.length} insider purchase(s) in last 90 days`);
  if (hasCsuite) parts.push('includes C-suite buying');
  if (isCluster) parts.push(`cluster buying (${uniqueInsiders.size} insiders)`);
  if (isLarge) parts.push(`large total amount ($${(totalAmount / 1e6).toFixed(2)}M)`);

  const mostRecent = purchases.reduce((latest, tx) =>
    new Date(tx.transactionDate) > new Date(latest.transactionDate) ? tx : latest,
  );

  return {
    type: 'insider',
    strength,
    description: parts.join('; '),
    date: mostRecent.transactionDate,
  };
}
