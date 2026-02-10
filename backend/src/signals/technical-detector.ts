// Technical analysis signal detector
// Uses SMA crossovers and RSI to detect technical signals

import type { Signal } from '../types.js';

/** Shape of FMP technical indicator response items */
export interface TechnicalIndicatorPoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sma?: number;
  rsi?: number;
}

/** Input data for technical analysis */
export interface TechnicalData {
  sma50: TechnicalIndicatorPoint[];
  sma200: TechnicalIndicatorPoint[];
  rsi: TechnicalIndicatorPoint[];
}

const RSI_OVERSOLD = 30;
const RSI_BOUNCE_THRESHOLD = 35; // RSI must rise above this after being oversold

/**
 * Detect technical signals from SMA and RSI data.
 * Returns signals for golden cross (50 SMA crossing above 200 SMA)
 * and RSI oversold bounces (RSI drops below 30 then rises).
 */
export function detectTechnicalSignals(data: TechnicalData | null | undefined): Signal[] {
  if (!data) return [];

  const signals: Signal[] = [];

  const goldenCrossSignal = detectGoldenCross(data.sma50, data.sma200);
  if (goldenCrossSignal) signals.push(goldenCrossSignal);

  const rsiSignal = detectRsiOversoldBounce(data.rsi);
  if (rsiSignal) signals.push(rsiSignal);

  return signals;
}

/**
 * Detect golden cross: 50-day SMA crossing above 200-day SMA.
 * Requires at least 2 data points where previously sma50 <= sma200
 * and now sma50 > sma200.
 */
function detectGoldenCross(
  sma50: TechnicalIndicatorPoint[],
  sma200: TechnicalIndicatorPoint[],
): Signal | null {
  if (!sma50?.length || !sma200?.length || sma50.length < 2 || sma200.length < 2) {
    return null;
  }

  // Data comes sorted most recent first from FMP
  // Build a date-keyed map of sma200 values
  const sma200Map = new Map<string, number>();
  for (const pt of sma200) {
    if (pt.sma != null) sma200Map.set(pt.date, pt.sma);
  }

  // Find matching dates where we have both SMAs
  const paired: { date: string; sma50: number; sma200: number }[] = [];
  for (const pt of sma50) {
    if (pt.sma != null && sma200Map.has(pt.date)) {
      paired.push({ date: pt.date, sma50: pt.sma, sma200: sma200Map.get(pt.date)! });
    }
  }

  if (paired.length < 2) return null;

  // Check if most recent point has sma50 > sma200 and a previous point had sma50 <= sma200
  const current = paired[0];
  if (current.sma50 <= current.sma200) return null;

  // Find the crossover: look for the most recent point where sma50 <= sma200
  let crossoverFound = false;
  for (let i = 1; i < paired.length; i++) {
    if (paired[i].sma50 <= paired[i].sma200) {
      crossoverFound = true;
      break;
    }
  }

  if (!crossoverFound) return null;

  // Score based on how decisively the cross happened
  const spreadPct = ((current.sma50 - current.sma200) / current.sma200) * 100;
  // Base 40 points for crossing, up to 60 more based on spread (max at 5% spread)
  const strength = Math.min(100, Math.max(0, Math.round(40 + Math.min(spreadPct / 5, 1) * 60)));

  return {
    type: 'technical',
    strength,
    title: 'Golden Cross Detected',
    description: `50-day SMA crossed above 200-day SMA with ${spreadPct.toFixed(1)}% spread`,
    detectedAt: current.date,
    metadata: {
      sma50: current.sma50,
      sma200: current.sma200,
      spreadPercent: Math.round(spreadPct * 100) / 100,
    },
  };
}

/**
 * Detect RSI oversold bounce: RSI drops below 30 then rises above threshold.
 * Indicates potential reversal from oversold conditions.
 */
function detectRsiOversoldBounce(rsi: TechnicalIndicatorPoint[]): Signal | null {
  if (!rsi?.length || rsi.length < 2) return null;

  // Data comes most recent first from FMP
  const current = rsi[0];
  if (current.rsi == null) return null;

  // Current RSI should be bouncing (above oversold but was recently oversold)
  if (current.rsi < RSI_OVERSOLD) {
    // Still oversold, not a bounce yet
    return null;
  }

  // Look for a recent oversold reading in the data
  let wasOversold = false;
  let lowestRsi = current.rsi;
  for (let i = 1; i < rsi.length; i++) {
    if (rsi[i].rsi != null && rsi[i].rsi! < RSI_OVERSOLD) {
      wasOversold = true;
      lowestRsi = Math.min(lowestRsi, rsi[i].rsi!);
      break;
    }
  }

  if (!wasOversold) return null;

  // Must have bounced meaningfully above the oversold zone
  if (current.rsi < RSI_BOUNCE_THRESHOLD) return null;

  // Score: base 30 for detecting bounce, up to 70 more based on recovery strength
  const recovery = current.rsi - lowestRsi;
  // Max score at recovery of 30+ points (e.g. RSI went from 20 to 50)
  const strength = Math.min(100, Math.max(0, Math.round(30 + Math.min(recovery / 30, 1) * 70)));

  return {
    type: 'technical',
    strength,
    title: 'RSI Oversold Bounce',
    description: `RSI bounced from ${lowestRsi.toFixed(0)} to ${current.rsi.toFixed(0)}, signaling potential reversal`,
    detectedAt: current.date,
    metadata: {
      currentRsi: Math.round(current.rsi * 100) / 100,
      lowestRsi: Math.round(lowestRsi * 100) / 100,
      recovery: Math.round(recovery * 100) / 100,
    },
  };
}
