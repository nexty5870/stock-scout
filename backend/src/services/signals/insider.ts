/**
 * Insider Trading Signal Detector (stub)
 *
 * Placeholder until full implementation is available.
 */

import type { SignalResult } from './types.js';

/**
 * Detect insider trading signal for a given stock symbol.
 */
export async function detectInsiderSignal(symbol: string): Promise<SignalResult> {
  return {
    signal: 'insider',
    symbol,
    strength: 0,
    description: 'Insider signal detector not yet implemented',
    detectedAt: new Date().toISOString(),
    details: {},
  };
}
