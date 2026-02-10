/**
 * Volume Anomaly Signal Detector (stub)
 *
 * Placeholder until full implementation is available.
 */

import type { SignalResult } from './types.js';

/**
 * Detect volume anomaly signal for a given stock symbol.
 */
export async function detectVolumeSignal(symbol: string): Promise<SignalResult> {
  return {
    signal: 'volume',
    symbol,
    strength: 0,
    description: 'Volume signal detector not yet implemented',
    detectedAt: new Date().toISOString(),
    details: {},
  };
}
