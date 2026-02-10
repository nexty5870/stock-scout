/**
 * Volume Anomaly Signal Detector
 *
 * Analyzes daily price/volume data to detect unusual volume spikes.
 * Strength scales linearly: 0 below 2x, 50 at 2x, 75 at 3x, 100 at 5x+.
 */

import { FMPClient } from '../../lib/fmp-client.js';
import type { DailyPrice } from './types.js';

export interface Signal {
  type: string;
  strength: number;
  description: string;
  date: string;
}

const fmpClient = new FMPClient();

/**
 * Calculate signal strength from volume ratio using linear interpolation.
 * < 2x → 0, 2x → 50, 3x → 75, 5x+ → 100
 */
export function calcStrength(ratio: number): number {
  if (ratio < 2) return 0;
  if (ratio >= 5) return 100;
  if (ratio <= 3) {
    // 2→50, 3→75: slope = 25 per 1x
    return 50 + (ratio - 2) * 25;
  }
  // 3→75, 5→100: slope = 12.5 per 1x
  return 75 + (ratio - 3) * 12.5;
}

export async function detectVolumeAnomaly(symbol: string): Promise<Signal | null> {
  const response = await fmpClient.getDailyPrices(symbol, 30);
  const prices = (response?.historical ?? []) as DailyPrice[];

  if (prices.length < 2) return null;

  // FMP returns most recent first
  const sorted = [...prices].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  const latest = sorted[0];
  const rest = sorted.slice(1);

  if (rest.length === 0) return null;

  const avgVolume = rest.reduce((sum, p) => sum + p.volume, 0) / rest.length;

  if (avgVolume === 0) return null;

  const ratio = latest.volume / avgVolume;
  const strength = Math.round(calcStrength(ratio));

  if (strength === 0) return null;

  return {
    type: 'volume',
    strength,
    description: `Volume ${ratio.toFixed(1)}x average (${latest.volume.toLocaleString()} vs avg ${Math.round(avgVolume).toLocaleString()})`,
    date: latest.date,
  };
}
