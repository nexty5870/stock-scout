import { describe, it, expect } from 'vitest';
import { detectTechnicalSignals, TechnicalData, TechnicalIndicatorPoint } from './technical-detector.js';

function makeSmaPoint(date: string, sma: number): TechnicalIndicatorPoint {
  return { date, open: 100, high: 105, low: 95, close: 100, volume: 1000, sma };
}

function makeRsiPoint(date: string, rsi: number): TechnicalIndicatorPoint {
  return { date, open: 100, high: 105, low: 95, close: 100, volume: 1000, rsi };
}

function emptyData(): TechnicalData {
  return { sma50: [], sma200: [], rsi: [] };
}

describe('detectTechnicalSignals', () => {
  it('returns empty array for null input', () => {
    expect(detectTechnicalSignals(null)).toEqual([]);
    expect(detectTechnicalSignals(undefined)).toEqual([]);
  });

  it('returns empty array when no technical signals present', () => {
    expect(detectTechnicalSignals(emptyData())).toEqual([]);
  });

  it('returns empty array when data is insufficient', () => {
    const data: TechnicalData = {
      sma50: [makeSmaPoint('2026-01-10', 50)],
      sma200: [makeSmaPoint('2026-01-10', 55)],
      rsi: [makeRsiPoint('2026-01-10', 50)],
    };
    expect(detectTechnicalSignals(data)).toEqual([]);
  });

  describe('golden cross', () => {
    it('detects golden cross when 50 SMA crosses above 200 SMA', () => {
      const data: TechnicalData = {
        sma50: [
          makeSmaPoint('2026-01-10', 105), // most recent: 50 > 200
          makeSmaPoint('2026-01-09', 98),  // previous: 50 < 200
        ],
        sma200: [
          makeSmaPoint('2026-01-10', 100),
          makeSmaPoint('2026-01-09', 100),
        ],
        rsi: [],
      };

      const signals = detectTechnicalSignals(data);
      expect(signals.length).toBeGreaterThanOrEqual(1);
      const gc = signals.find(s => s.title === 'Golden Cross Detected');
      expect(gc).toBeDefined();
      expect(gc!.type).toBe('technical');
      expect(gc!.strength).toBeGreaterThanOrEqual(0);
      expect(gc!.strength).toBeLessThanOrEqual(100);
      expect(gc!.detectedAt).toBe('2026-01-10');
    });

    it('does not detect golden cross when 50 SMA is below 200 SMA', () => {
      const data: TechnicalData = {
        sma50: [
          makeSmaPoint('2026-01-10', 95),
          makeSmaPoint('2026-01-09', 90),
        ],
        sma200: [
          makeSmaPoint('2026-01-10', 100),
          makeSmaPoint('2026-01-09', 100),
        ],
        rsi: [],
      };

      const signals = detectTechnicalSignals(data);
      expect(signals.find(s => s.title === 'Golden Cross Detected')).toBeUndefined();
    });

    it('does not fire if 50 SMA was always above 200 SMA', () => {
      const data: TechnicalData = {
        sma50: [
          makeSmaPoint('2026-01-10', 110),
          makeSmaPoint('2026-01-09', 108),
          makeSmaPoint('2026-01-08', 105),
        ],
        sma200: [
          makeSmaPoint('2026-01-10', 100),
          makeSmaPoint('2026-01-09', 100),
          makeSmaPoint('2026-01-08', 100),
        ],
        rsi: [],
      };

      const signals = detectTechnicalSignals(data);
      expect(signals.find(s => s.title === 'Golden Cross Detected')).toBeUndefined();
    });

    it('strength increases with larger spread', () => {
      // Small spread
      const small: TechnicalData = {
        sma50: [makeSmaPoint('2026-01-10', 101), makeSmaPoint('2026-01-09', 99)],
        sma200: [makeSmaPoint('2026-01-10', 100), makeSmaPoint('2026-01-09', 100)],
        rsi: [],
      };
      // Large spread
      const large: TechnicalData = {
        sma50: [makeSmaPoint('2026-01-10', 110), makeSmaPoint('2026-01-09', 99)],
        sma200: [makeSmaPoint('2026-01-10', 100), makeSmaPoint('2026-01-09', 100)],
        rsi: [],
      };

      const smallSignals = detectTechnicalSignals(small);
      const largeSignals = detectTechnicalSignals(large);
      const smallGC = smallSignals.find(s => s.title === 'Golden Cross Detected');
      const largeGC = largeSignals.find(s => s.title === 'Golden Cross Detected');
      expect(smallGC).toBeDefined();
      expect(largeGC).toBeDefined();
      expect(largeGC!.strength).toBeGreaterThan(smallGC!.strength);
    });
  });

  describe('RSI oversold bounce', () => {
    it('detects RSI oversold bounce', () => {
      const data: TechnicalData = {
        sma50: [],
        sma200: [],
        rsi: [
          makeRsiPoint('2026-01-10', 45), // current: bounced above 35
          makeRsiPoint('2026-01-09', 25), // was oversold
        ],
      };

      const signals = detectTechnicalSignals(data);
      const bounce = signals.find(s => s.title === 'RSI Oversold Bounce');
      expect(bounce).toBeDefined();
      expect(bounce!.type).toBe('technical');
      expect(bounce!.strength).toBeGreaterThanOrEqual(0);
      expect(bounce!.strength).toBeLessThanOrEqual(100);
    });

    it('does not fire when RSI is still oversold', () => {
      const data: TechnicalData = {
        sma50: [],
        sma200: [],
        rsi: [
          makeRsiPoint('2026-01-10', 25), // still oversold
          makeRsiPoint('2026-01-09', 20),
        ],
      };

      const signals = detectTechnicalSignals(data);
      expect(signals.find(s => s.title === 'RSI Oversold Bounce')).toBeUndefined();
    });

    it('does not fire when RSI was never oversold', () => {
      const data: TechnicalData = {
        sma50: [],
        sma200: [],
        rsi: [
          makeRsiPoint('2026-01-10', 55),
          makeRsiPoint('2026-01-09', 50),
          makeRsiPoint('2026-01-08', 45),
        ],
      };

      const signals = detectTechnicalSignals(data);
      expect(signals.find(s => s.title === 'RSI Oversold Bounce')).toBeUndefined();
    });

    it('does not fire when bounce is too weak', () => {
      const data: TechnicalData = {
        sma50: [],
        sma200: [],
        rsi: [
          makeRsiPoint('2026-01-10', 31), // barely above 30, below bounce threshold of 35
          makeRsiPoint('2026-01-09', 28),
        ],
      };

      const signals = detectTechnicalSignals(data);
      expect(signals.find(s => s.title === 'RSI Oversold Bounce')).toBeUndefined();
    });

    it('strength increases with stronger recovery', () => {
      const weak: TechnicalData = {
        sma50: [], sma200: [],
        rsi: [makeRsiPoint('2026-01-10', 38), makeRsiPoint('2026-01-09', 25)],
      };
      const strong: TechnicalData = {
        sma50: [], sma200: [],
        rsi: [makeRsiPoint('2026-01-10', 60), makeRsiPoint('2026-01-09', 20)],
      };

      const weakBounce = detectTechnicalSignals(weak).find(s => s.title === 'RSI Oversold Bounce');
      const strongBounce = detectTechnicalSignals(strong).find(s => s.title === 'RSI Oversold Bounce');
      expect(weakBounce).toBeDefined();
      expect(strongBounce).toBeDefined();
      expect(strongBounce!.strength).toBeGreaterThan(weakBounce!.strength);
    });
  });

  it('can return both golden cross and RSI bounce signals', () => {
    const data: TechnicalData = {
      sma50: [makeSmaPoint('2026-01-10', 105), makeSmaPoint('2026-01-09', 98)],
      sma200: [makeSmaPoint('2026-01-10', 100), makeSmaPoint('2026-01-09', 100)],
      rsi: [makeRsiPoint('2026-01-10', 45), makeRsiPoint('2026-01-09', 25)],
    };

    const signals = detectTechnicalSignals(data);
    expect(signals.length).toBe(2);
    expect(signals.some(s => s.title === 'Golden Cross Detected')).toBe(true);
    expect(signals.some(s => s.title === 'RSI Oversold Bounce')).toBe(true);
  });

  it('all signals have strength between 0 and 100', () => {
    const data: TechnicalData = {
      sma50: [makeSmaPoint('2026-01-10', 200), makeSmaPoint('2026-01-09', 50)],
      sma200: [makeSmaPoint('2026-01-10', 100), makeSmaPoint('2026-01-09', 100)],
      rsi: [makeRsiPoint('2026-01-10', 90), makeRsiPoint('2026-01-09', 5)],
    };

    const signals = detectTechnicalSignals(data);
    for (const s of signals) {
      expect(s.strength).toBeGreaterThanOrEqual(0);
      expect(s.strength).toBeLessThanOrEqual(100);
    }
  });
});
