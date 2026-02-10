// Volume spike signal detector
// Compares current volume against 50-day average to detect unusual activity

import type { Signal } from '../types.js';

/** Quote data from FMP (subset of fields we need) */
export interface QuoteData {
  symbol: string;
  volume: number;
  avgVolume: number; // FMP provides this as ~50-day avg
  previousClose?: number;
  price?: number;
}

/** Historical daily data point for computing volume averages */
export interface HistoricalDataPoint {
  date: string;
  volume: number;
  close?: number;
}

interface VolumeAnalysis {
  currentVolume: number;
  avgVolume50: number;
  volumeRatio: number; // current / avg
  sustainedDays: number; // consecutive days above 1.5x average
  maxRecentRatio: number; // highest single-day ratio in last 10 days
}

const MIN_VOLUME_RATIO = 2.0; // must be at least 2x average to generate signal
const SUSTAINED_THRESHOLD = 1.5; // 1.5x counts as elevated
const SUSTAINED_LOOKBACK = 10; // look back 10 trading days for sustained pattern

function analyzeVolume(
  quote: QuoteData,
  history: HistoricalDataPoint[],
): VolumeAnalysis {
  // Compute 50-day average from history if available, otherwise use quote.avgVolume
  let avgVolume50 = quote.avgVolume || 0;

  if (history.length >= 10) {
    const sorted = [...history].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
    // Use up to 50 days for average, skip the most recent day (that's "current")
    const forAvg = sorted.slice(1, 51);
    if (forAvg.length > 0) {
      avgVolume50 =
        forAvg.reduce((sum, d) => sum + d.volume, 0) / forAvg.length;
    }
  }

  const currentVolume = quote.volume || 0;
  const volumeRatio = avgVolume50 > 0 ? currentVolume / avgVolume50 : 0;

  // Check for sustained elevated volume in recent days
  let sustainedDays = 0;
  let maxRecentRatio = volumeRatio;

  if (history.length >= 2 && avgVolume50 > 0) {
    const sorted = [...history].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
    const recent = sorted.slice(0, SUSTAINED_LOOKBACK);

    for (const day of recent) {
      const ratio = day.volume / avgVolume50;
      if (ratio >= SUSTAINED_THRESHOLD) {
        sustainedDays++;
      }
      if (ratio > maxRecentRatio) {
        maxRecentRatio = ratio;
      }
    }
  }

  return {
    currentVolume,
    avgVolume50,
    volumeRatio,
    sustainedDays,
    maxRecentRatio,
  };
}

function computeStrength(analysis: VolumeAnalysis): number {
  if (analysis.volumeRatio < MIN_VOLUME_RATIO) {
    return 0;
  }

  // Spike magnitude component (0-50 points)
  // 2x = 10pts, 3x = 25pts, 5x = 40pts, 10x+ = 50pts
  let spikeScore: number;
  const ratio = analysis.volumeRatio;
  if (ratio >= 10) {
    spikeScore = 50;
  } else if (ratio >= 5) {
    spikeScore = 40 + ((ratio - 5) / 5) * 10;
  } else if (ratio >= 3) {
    spikeScore = 25 + ((ratio - 3) / 2) * 15;
  } else {
    // 2x to 3x
    spikeScore = 10 + ((ratio - 2) / 1) * 15;
  }

  // Sustained volume component (0-50 points)
  // Sustained elevated volume is more meaningful than a one-off spike
  // Each sustained day adds points, up to 50
  const sustainedScore = Math.min(50, analysis.sustainedDays * 10);

  const raw = spikeScore + sustainedScore;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

function buildDescription(analysis: VolumeAnalysis): string {
  const ratioStr = analysis.volumeRatio.toFixed(1);
  const parts: string[] = [
    `Volume is ${ratioStr}x the 50-day average`,
  ];

  if (analysis.sustainedDays >= 3) {
    parts.push(
      `sustained elevated volume for ${analysis.sustainedDays} of last ${SUSTAINED_LOOKBACK} trading days`,
    );
  } else if (analysis.sustainedDays > 0) {
    parts.push(
      `${analysis.sustainedDays} day(s) of elevated volume recently`,
    );
  }

  return parts.join('; ') + '.';
}

/**
 * Detect volume spike signals from quote and historical data.
 * Returns Signal[] with type 'volume', strength 0-100.
 * Returns empty array when volume is within normal range.
 */
export function detectVolumeSignals(
  quote: QuoteData | null | undefined,
  history: HistoricalDataPoint[] = [],
): Signal[] {
  if (!quote || !quote.volume) {
    return [];
  }

  const analysis = analyzeVolume(quote, history);

  const strength = computeStrength(analysis);
  if (strength === 0) {
    return [];
  }

  const now = new Date().toISOString().split('T')[0];

  return [
    {
      type: 'volume',
      strength,
      title: `Unusual Volume: ${analysis.volumeRatio.toFixed(1)}x Average`,
      description: buildDescription(analysis),
      detectedAt: now,
      metadata: {
        currentVolume: analysis.currentVolume,
        avgVolume50: Math.round(analysis.avgVolume50),
        volumeRatio: Number(analysis.volumeRatio.toFixed(2)),
        sustainedDays: analysis.sustainedDays,
      },
    },
  ];
}
