/**
 * Revenue Acceleration Signal Detector
 *
 * Analyzes quarterly revenue data to detect growth acceleration.
 * Uses FMP /income-statement endpoint for quarterly data.
 */

import { FMPClient } from '../../lib/fmp-client.js';
import type { SignalResult } from './types.js';

/** FMP income statement response item (partial) */
interface IncomeStatementItem {
  date: string;
  revenue: number;
  [key: string]: unknown;
}

const fmpClient = new FMPClient();

/**
 * Calculate quarter-over-quarter revenue growth rates.
 * Returns growth rates from oldest-to-newest pair to newest pair.
 * Items should be ordered newest-first (FMP default).
 */
function calcQoQGrowthRates(statements: IncomeStatementItem[]): number[] {
  // FMP returns newest first; reverse to get chronological order
  const chronological = [...statements].reverse();
  const rates: number[] = [];

  for (let i = 1; i < chronological.length; i++) {
    const prev = chronological[i - 1].revenue;
    const curr = chronological[i].revenue;
    if (prev === 0) {
      rates.push(0);
    } else {
      rates.push(((curr - prev) / Math.abs(prev)) * 100);
    }
  }

  return rates;
}

/**
 * Detect revenue acceleration signal for a given stock symbol.
 */
export async function detectRevenueSignal(symbol: string): Promise<SignalResult> {
  const now = new Date().toISOString();

  const statements = (await fmpClient.getIncomeStatement(symbol, 'quarter')) as IncomeStatementItem[];

  // Need at least 3 quarters to get 2 growth rates for comparison
  if (!statements || statements.length < 3) {
    return {
      signal: 'revenue',
      symbol,
      strength: 0,
      description: 'Insufficient quarterly revenue data',
      detectedAt: now,
      details: { quartersAvailable: statements?.length ?? 0 },
    };
  }

  // Take up to 8 quarters (newest first from API), compute growth rates
  const data = statements.slice(0, 8);
  const growthRates = calcQoQGrowthRates(data);

  if (growthRates.length < 2) {
    return {
      signal: 'revenue',
      symbol,
      strength: 0,
      description: 'Insufficient data for growth comparison',
      detectedAt: now,
      details: { growthRates },
    };
  }

  // Most recent growth rate and the one before it
  const currentGrowth = growthRates[growthRates.length - 1];
  const previousGrowth = growthRates[growthRates.length - 2];

  const isPositiveGrowth = currentGrowth > 0;
  const isAccelerating = currentGrowth > previousGrowth;
  const isStrongAcceleration = isAccelerating && currentGrowth > 20;

  let strength: number;
  let description: string;

  if (!isPositiveGrowth) {
    strength = 0;
    description = `Revenue declining: ${currentGrowth.toFixed(1)}% QoQ`;
  } else if (isStrongAcceleration) {
    strength = 100;
    description = `Strong revenue acceleration: ${currentGrowth.toFixed(1)}% QoQ (prev ${previousGrowth.toFixed(1)}%)`;
  } else if (isAccelerating) {
    strength = 70;
    description = `Revenue accelerating: ${currentGrowth.toFixed(1)}% QoQ (prev ${previousGrowth.toFixed(1)}%)`;
  } else {
    // Positive but not accelerating (steady or decelerating)
    if (currentGrowth > 0 && currentGrowth <= previousGrowth) {
      strength = currentGrowth > 0 ? 40 : 0;
      description = `Steady revenue growth: ${currentGrowth.toFixed(1)}% QoQ (prev ${previousGrowth.toFixed(1)}%)`;
    } else {
      strength = 0;
      description = `Revenue decelerating: ${currentGrowth.toFixed(1)}% QoQ (prev ${previousGrowth.toFixed(1)}%)`;
    }
  }

  return {
    signal: 'revenue',
    symbol,
    strength,
    description,
    detectedAt: now,
    details: {
      currentQoQGrowth: currentGrowth,
      previousQoQGrowth: previousGrowth,
      growthRates,
      quartersAnalyzed: data.length,
    },
  };
}
