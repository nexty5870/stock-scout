/**
 * Scanner Service — scans the stock universe, scores each stock, and caches results.
 */

import { screenMidCapTech, type Stock } from './screener.js';
import { calculateScoutScore } from './scout-score.js';

type SignalType = 'insider' | 'institutional' | 'volume' | 'revenue' | 'technical';

interface Signal {
  type: SignalType;
  strength: number;
  description: string;
  date: string;
}

interface ScoutResult {
  stock: Stock;
  signals: Signal[];
  scoutScore: number;
  breakdown: Record<SignalType, number>;
}

interface ScanResponse {
  results: ScoutResult[];
  lastScanned: string;
  universeSize: number;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

let cachedResponse: ScanResponse | null = null;
let cachedAt = 0;

/**
 * Process items with limited concurrency.
 */
async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;

  async function worker(): Promise<void> {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

/**
 * Scan the stock universe and return scored results.
 * Results are cached for 1 hour.
 */
export async function scan(): Promise<ScanResponse> {
  // Return cached if still valid
  if (cachedResponse && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedResponse;
  }

  const stocks = await screenMidCapTech();

  const results = await mapWithConcurrency<Stock, ScoutResult>(
    stocks,
    3,
    async (stock) => {
      const { signals, scoutScore, breakdown } = await calculateScoutScore(stock.symbol);
      return {
        stock,
        signals,
        scoutScore,
        breakdown,
      };
    },
  );

  // Sort by scoutScore descending
  results.sort((a, b) => b.scoutScore - a.scoutScore);

  const response: ScanResponse = {
    results,
    lastScanned: new Date().toISOString(),
    universeSize: stocks.length,
  };

  cachedResponse = response;
  cachedAt = Date.now();

  return response;
}

/**
 * Clear the scan cache (for testing).
 */
export function clearScanCache(): void {
  cachedResponse = null;
  cachedAt = 0;
}
