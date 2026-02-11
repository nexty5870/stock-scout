import { describe, it, expect } from 'vitest';
import { calculateScoutScore } from './scout-score.js';
import type { Signal } from '../types.js';

function makeSignal(type: Signal['type'], strength: number): Signal {
  return {
    type,
    strength,
    title: `${type} signal`,
    description: `Test ${type} signal`,
    detectedAt: new Date().toISOString(),
  };
}

describe('calculateScoutScore', () => {
  it('returns scoutScore 0 when no signals provided', () => {
    const result = calculateScoutScore([]);
    expect(result.scoutScore).toBe(0);
    expect(result.breakdown).toEqual({
      insider: 0,
      institutional: 0,
      revenue: 0,
      volume: 0,
      technical: 0,
    });
  });

  it('returns breakdown with a score for each SignalType', () => {
    const signals: Signal[] = [makeSignal('insider', 80)];
    const result = calculateScoutScore(signals);
    expect(result.breakdown).toHaveProperty('insider');
    expect(result.breakdown).toHaveProperty('institutional');
    expect(result.breakdown).toHaveProperty('revenue');
    expect(result.breakdown).toHaveProperty('volume');
    expect(result.breakdown).toHaveProperty('technical');
  });

  it('applies correct weights: insider 30%, institutional 25%, revenue 20%, volume 15%, technical 10%', () => {
    // All signals at 100 => weighted sum = 100
    const signals: Signal[] = [
      makeSignal('insider', 100),
      makeSignal('institutional', 100),
      makeSignal('revenue', 100),
      makeSignal('volume', 100),
      makeSignal('technical', 100),
    ];
    const result = calculateScoutScore(signals);
    expect(result.scoutScore).toBe(100);
  });

  it('calculates weighted score correctly with varied strengths', () => {
    const signals: Signal[] = [
      makeSignal('insider', 80),       // 80 * 0.30 = 24
      makeSignal('institutional', 60), // 60 * 0.25 = 15
      makeSignal('revenue', 40),       // 40 * 0.20 = 8
      makeSignal('volume', 20),        // 20 * 0.15 = 3
      makeSignal('technical', 10),     // 10 * 0.10 = 1
    ];
    // Total = 51
    const result = calculateScoutScore(signals);
    expect(result.scoutScore).toBe(51);
    expect(result.breakdown.insider).toBe(80);
    expect(result.breakdown.institutional).toBe(60);
    expect(result.breakdown.revenue).toBe(40);
    expect(result.breakdown.volume).toBe(20);
    expect(result.breakdown.technical).toBe(10);
  });

  it('uses max strength when multiple signals of same type exist', () => {
    const signals: Signal[] = [
      makeSignal('insider', 50),
      makeSignal('insider', 90),
      makeSignal('insider', 70),
    ];
    const result = calculateScoutScore(signals);
    expect(result.breakdown.insider).toBe(90);
    // 90 * 0.30 = 27
    expect(result.scoutScore).toBe(27);
  });

  it('keeps scoutScore in 0-100 range', () => {
    const result = calculateScoutScore([]);
    expect(result.scoutScore).toBeGreaterThanOrEqual(0);
    expect(result.scoutScore).toBeLessThanOrEqual(100);

    const fullSignals: Signal[] = [
      makeSignal('insider', 100),
      makeSignal('institutional', 100),
      makeSignal('revenue', 100),
      makeSignal('volume', 100),
      makeSignal('technical', 100),
    ];
    const fullResult = calculateScoutScore(fullSignals);
    expect(fullResult.scoutScore).toBeGreaterThanOrEqual(0);
    expect(fullResult.scoutScore).toBeLessThanOrEqual(100);
  });

  it('handles single signal type correctly', () => {
    const signals: Signal[] = [makeSignal('volume', 60)];
    // 60 * 0.15 = 9
    const result = calculateScoutScore(signals);
    expect(result.scoutScore).toBe(9);
    expect(result.breakdown.volume).toBe(60);
    expect(result.breakdown.insider).toBe(0);
  });
});
