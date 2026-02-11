import { describe, it, expect } from 'vitest';
import {
  detectVolumeSignals,
  QuoteData,
  HistoricalDataPoint,
} from './volume-detector.js';

function makeQuote(overrides: Partial<QuoteData> = {}): QuoteData {
  return {
    symbol: 'TEST',
    volume: 1_000_000,
    avgVolume: 500_000,
    ...overrides,
  };
}

function makeHistory(
  days: number,
  baseVolume: number,
  overrides: Partial<HistoricalDataPoint>[] = [],
): HistoricalDataPoint[] {
  const points: HistoricalDataPoint[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    points.push({
      date: date.toISOString().split('T')[0],
      volume: baseVolume,
      close: 100,
      ...overrides[i],
    });
  }
  return points;
}

describe('detectVolumeSignals', () => {
  it('returns empty array for null/undefined quote', () => {
    expect(detectVolumeSignals(null)).toEqual([]);
    expect(detectVolumeSignals(undefined)).toEqual([]);
  });

  it('returns empty array when volume is 0', () => {
    expect(detectVolumeSignals(makeQuote({ volume: 0 }))).toEqual([]);
  });

  it('returns empty array when volume is below 2x average', () => {
    const quote = makeQuote({ volume: 800_000, avgVolume: 500_000 }); // 1.6x
    const history = makeHistory(50, 500_000);
    expect(detectVolumeSignals(quote, history)).toEqual([]);
  });

  it('returns empty array when volume equals average', () => {
    const quote = makeQuote({ volume: 500_000, avgVolume: 500_000 });
    const history = makeHistory(50, 500_000);
    expect(detectVolumeSignals(quote, history)).toEqual([]);
  });

  it('produces signal when volume is 2x+ average', () => {
    // Current volume = 1M, history all 500k -> avg ~500k, ratio ~2x
    const quote = makeQuote({ volume: 1_000_000 });
    const history = makeHistory(50, 500_000);
    const signals = detectVolumeSignals(quote, history);

    expect(signals.length).toBe(1);
    expect(signals[0].type).toBe('volume');
    expect(signals[0].strength).toBeGreaterThanOrEqual(1);
    expect(signals[0].strength).toBeLessThanOrEqual(100);
  });

  it('strength is always between 0 and 100', () => {
    // Extreme volume spike
    const quote = makeQuote({ volume: 50_000_000 }); // 100x
    const history = makeHistory(50, 500_000);
    const signals = detectVolumeSignals(quote, history);

    expect(signals.length).toBe(1);
    expect(signals[0].strength).toBeLessThanOrEqual(100);
    expect(signals[0].strength).toBeGreaterThanOrEqual(0);
  });

  it('scores higher for sustained volume increases vs one-off spikes', () => {
    // One-off spike: current volume high, but history is all normal
    const quoteOneOff = makeQuote({ volume: 1_500_000 }); // 3x
    const historyNormal = makeHistory(50, 500_000);
    const signalsOneOff = detectVolumeSignals(quoteOneOff, historyNormal);

    // Sustained: current volume high AND recent history also elevated
    const quoteSustained = makeQuote({ volume: 1_500_000 }); // 3x
    const historySustained = makeHistory(50, 500_000);
    // Make last 5 days elevated (these are index 0-4, most recent first)
    for (let i = 0; i < 5; i++) {
      historySustained[i].volume = 1_200_000; // 2.4x avg
    }
    const signalsSustained = detectVolumeSignals(
      quoteSustained,
      historySustained,
    );

    expect(signalsOneOff.length).toBe(1);
    expect(signalsSustained.length).toBe(1);
    expect(signalsSustained[0].strength).toBeGreaterThan(
      signalsOneOff[0].strength,
    );
  });

  it('uses quote avgVolume when history is insufficient', () => {
    const quote = makeQuote({ volume: 2_000_000, avgVolume: 500_000 }); // 4x
    // No history provided
    const signals = detectVolumeSignals(quote);

    expect(signals.length).toBe(1);
    expect(signals[0].type).toBe('volume');
    expect(signals[0].strength).toBeGreaterThan(0);
  });

  it('signal has correct structure and metadata', () => {
    const quote = makeQuote({ volume: 2_500_000 }); // 5x
    const history = makeHistory(50, 500_000);
    const signals = detectVolumeSignals(quote, history);

    expect(signals.length).toBe(1);
    const s = signals[0];
    expect(s.type).toBe('volume');
    expect(s.title).toContain('Unusual Volume');
    expect(s.description).toContain('50-day average');
    expect(s.detectedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(s.metadata).toBeDefined();
    expect(s.metadata!.currentVolume).toBe(2_500_000);
    expect(s.metadata!.volumeRatio).toBeGreaterThan(0);
  });

  it('higher volume ratio produces higher strength', () => {
    const history = makeHistory(50, 500_000);

    const signals2x = detectVolumeSignals(
      makeQuote({ volume: 1_000_000 }),
      history,
    );
    const signals5x = detectVolumeSignals(
      makeQuote({ volume: 2_500_000 }),
      history,
    );

    expect(signals2x.length).toBe(1);
    expect(signals5x.length).toBe(1);
    expect(signals5x[0].strength).toBeGreaterThan(signals2x[0].strength);
  });

  it('returns empty array when avgVolume is 0 and no history', () => {
    const quote = makeQuote({ volume: 1_000_000, avgVolume: 0 });
    expect(detectVolumeSignals(quote)).toEqual([]);
  });
});
