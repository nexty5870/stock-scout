/**
 * Technical Breakout Signal Detector
 *
 * Detects technical breakout patterns using SMA crossovers and volume analysis.
 * Uses FMP technical indicators (50/200 SMA) and quote data.
 */

import { FMPClient } from '../../lib/fmp-client.js';
import type { SignalResult } from './types.js';

/** FMP technical indicator response item */
interface TechnicalIndicatorItem {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sma: number;
  [key: string]: unknown;
}

/** FMP quote response item */
interface QuoteItem {
  symbol: string;
  price: number;
  volume: number;
  avgVolume: number;
  [key: string]: unknown;
}

const fmpClient = new FMPClient();

/**
 * Detect technical breakout signal for a given stock symbol.
 *
 * Signal strength:
 * - 30: price above 50-day SMA only
 * - 60: price above 200-day SMA
 * - 80: golden cross (50 SMA > 200 SMA)
 * - 100: golden cross on above-average volume
 * - 0: no breakout detected or missing data
 */
export async function detectTechnicalSignal(symbol: string): Promise<SignalResult> {
  const now = new Date().toISOString();

  let sma50Data: TechnicalIndicatorItem[];
  let sma200Data: TechnicalIndicatorItem[];
  let quoteData: QuoteItem[];

  try {
    [sma50Data, sma200Data, quoteData] = await Promise.all([
      fmpClient.getTechnicalIndicator(symbol, 'sma', 50) as Promise<TechnicalIndicatorItem[]>,
      fmpClient.getTechnicalIndicator(symbol, 'sma', 200) as Promise<TechnicalIndicatorItem[]>,
      fmpClient.getQuote(symbol) as Promise<QuoteItem[]>,
    ]);
  } catch {
    return {
      signal: 'technical',
      symbol,
      strength: 0,
      description: 'Failed to fetch technical data',
      detectedAt: now,
      details: {},
    };
  }

  // Validate data availability
  if (
    !sma50Data?.length ||
    !sma200Data?.length ||
    !quoteData?.length
  ) {
    return {
      signal: 'technical',
      symbol,
      strength: 0,
      description: 'Insufficient technical indicator data',
      detectedAt: now,
      details: {
        sma50Available: sma50Data?.length ?? 0,
        sma200Available: sma200Data?.length ?? 0,
        quoteAvailable: quoteData?.length ?? 0,
      },
    };
  }

  const quote = quoteData[0];
  const price = quote.price;
  const currentVolume = quote.volume;
  const avgVolume = quote.avgVolume;

  // Most recent SMA values (FMP returns newest first)
  const sma50 = sma50Data[0].sma;
  const sma200 = sma200Data[0].sma;

  if (sma50 == null || sma200 == null || price == null) {
    return {
      signal: 'technical',
      symbol,
      strength: 0,
      description: 'Missing SMA or price data',
      detectedAt: now,
      details: { sma50, sma200, price },
    };
  }

  const aboveSma50 = price > sma50;
  const aboveSma200 = price > sma200;
  const goldenCross = sma50 > sma200;
  const highVolume = avgVolume > 0 && currentVolume > avgVolume * 1.2;

  let strength: number;
  let description: string;

  if (goldenCross && highVolume) {
    strength = 100;
    description = `Golden cross on high volume: price $${price.toFixed(2)}, 50 SMA $${sma50.toFixed(2)} > 200 SMA $${sma200.toFixed(2)}, volume ${(currentVolume / 1e6).toFixed(1)}M vs avg ${(avgVolume / 1e6).toFixed(1)}M`;
  } else if (goldenCross) {
    strength = 80;
    description = `Golden cross: price $${price.toFixed(2)}, 50 SMA $${sma50.toFixed(2)} > 200 SMA $${sma200.toFixed(2)}`;
  } else if (aboveSma200) {
    strength = 60;
    description = `Price above 200-day SMA: $${price.toFixed(2)} > $${sma200.toFixed(2)}`;
  } else if (aboveSma50) {
    strength = 30;
    description = `Price above 50-day SMA only: $${price.toFixed(2)} > $${sma50.toFixed(2)}, below 200-day $${sma200.toFixed(2)}`;
  } else {
    strength = 0;
    description = `No breakout: price $${price.toFixed(2)} below 50-day SMA $${sma50.toFixed(2)}`;
  }

  return {
    signal: 'technical',
    symbol,
    strength,
    description,
    detectedAt: now,
    details: {
      price,
      sma50,
      sma200,
      currentVolume,
      avgVolume,
      aboveSma50,
      aboveSma200,
      goldenCross,
      highVolume,
    },
  };
}
