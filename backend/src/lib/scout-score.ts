import type { Signal, SignalType } from '../types.js';

const WEIGHTS: Record<SignalType, number> = {
  insider: 0.30,
  institutional: 0.25,
  revenue: 0.20,
  volume: 0.15,
  technical: 0.10,
};

const ALL_SIGNAL_TYPES: SignalType[] = ['insider', 'institutional', 'revenue', 'volume', 'technical'];

export interface ScoutScoreResult {
  scoutScore: number;
  breakdown: Record<SignalType, number>;
}

/**
 * Calculate a weighted scout score from an array of signals.
 * Each signal type contributes its highest strength value, weighted by importance.
 * Returns scoutScore 0-100 and a breakdown per signal type.
 */
export function calculateScoutScore(signals: Signal[]): ScoutScoreResult {
  // Build breakdown: take the max strength per signal type
  const breakdown: Record<SignalType, number> = {
    insider: 0,
    institutional: 0,
    revenue: 0,
    volume: 0,
    technical: 0,
  };

  for (const signal of signals) {
    if (signal.type in breakdown) {
      breakdown[signal.type] = Math.max(breakdown[signal.type], signal.strength);
    }
  }

  // Weighted average
  let scoutScore = 0;
  for (const type of ALL_SIGNAL_TYPES) {
    scoutScore += breakdown[type] * WEIGHTS[type];
  }

  // Clamp to 0-100
  scoutScore = Math.round(Math.max(0, Math.min(100, scoutScore)));

  return { scoutScore, breakdown };
}
