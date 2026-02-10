/**
 * Composite Scout Score Calculator
 *
 * Computes a weighted composite score from all 5 signal detectors.
 */

import type { SignalResult } from './signals/types.js';
type SignalType = 'insider' | 'institutional' | 'volume' | 'revenue' | 'technical';

interface Signal {
  type: SignalType;
  strength: number;
  description: string;
  date: string;
}

import { detectInsiderSignal } from './signals/insider.js';
import { detectInstitutionalSignal } from './signals/institutional.js';
import { detectVolumeSignal } from './signals/volume.js';
import { detectRevenueSignal } from './signals/revenue.js';
import { detectTechnicalSignal } from './signals/technical.js';

/** Weights for each signal type (must sum to 1.0) */
const WEIGHTS: Record<SignalType, number> = {
  insider: 0.30,
  institutional: 0.25,
  revenue: 0.20,
  volume: 0.15,
  technical: 0.10,
};

interface ScoutScoreResult {
  signals: Signal[];
  scoutScore: number;
  breakdown: Record<SignalType, number>;
}

/**
 * Convert a SignalResult from a detector into the shared Signal type.
 */
function toSignal(result: SignalResult): Signal {
  return {
    type: result.signal as SignalType,
    strength: result.strength,
    description: result.description,
    date: result.detectedAt,
  };
}

/**
 * Calculate the composite Scout Score for a given symbol.
 * Runs all 5 detectors concurrently; failed detectors default to strength 0.
 */
export async function calculateScoutScore(symbol: string): Promise<ScoutScoreResult> {
  const detectors: { type: SignalType; fn: (s: string) => Promise<SignalResult> }[] = [
    { type: 'insider', fn: detectInsiderSignal },
    { type: 'institutional', fn: detectInstitutionalSignal },
    { type: 'volume', fn: detectVolumeSignal },
    { type: 'revenue', fn: detectRevenueSignal },
    { type: 'technical', fn: detectTechnicalSignal },
  ];

  const results = await Promise.allSettled(
    detectors.map((d) => d.fn(symbol))
  );

  const signals: Signal[] = [];
  const breakdown = {} as Record<SignalType, number>;
  let scoutScore = 0;

  for (let i = 0; i < detectors.length; i++) {
    const { type } = detectors[i];
    const result = results[i];
    const weight = WEIGHTS[type];

    let strength = 0;
    if (result.status === 'fulfilled') {
      strength = result.value.strength;
      signals.push(toSignal(result.value));
    } else {
      // Failed detector — use strength 0
      signals.push({
        type,
        strength: 0,
        description: `${type} detector failed`,
        date: new Date().toISOString(),
      });
    }

    const weighted = strength * weight;
    breakdown[type] = weighted;
    scoutScore += weighted;
  }

  return {
    signals,
    scoutScore: Math.round(scoutScore),
    breakdown,
  };
}
