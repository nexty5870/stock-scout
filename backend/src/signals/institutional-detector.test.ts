import { describe, it, expect } from 'vitest';
import { detectInstitutionalSignals, InstitutionalHolder } from './institutional-detector.js';

function makeHolder(overrides: Partial<InstitutionalHolder> = {}): InstitutionalHolder {
  return {
    holder: 'Generic Fund LLC',
    shares: 50000,
    dateReported: '2026-01-15',
    change: 10000,
    ...overrides,
  };
}

describe('detectInstitutionalSignals', () => {
  it('returns empty array for empty input', () => {
    expect(detectInstitutionalSignals([])).toEqual([]);
  });

  it('returns empty array for null/undefined input', () => {
    expect(detectInstitutionalSignals(null as unknown as InstitutionalHolder[])).toEqual([]);
  });

  it('returns empty array when no holders have shares', () => {
    const holders = [makeHolder({ shares: 0 })];
    expect(detectInstitutionalSignals(holders)).toEqual([]);
  });

  it('returns empty array when all holders decreased', () => {
    const holders = [
      makeHolder({ change: -5000 }),
      makeHolder({ holder: 'Other Fund', change: -3000 }),
    ];
    expect(detectInstitutionalSignals(holders)).toEqual([]);
  });

  it('detects new positions (change equals shares)', () => {
    const holders = [
      makeHolder({ holder: 'New Fund A', shares: 10000, change: 10000 }),
      makeHolder({ holder: 'New Fund B', shares: 20000, change: 20000 }),
    ];
    const signals = detectInstitutionalSignals(holders);
    expect(signals).toHaveLength(1);
    expect(signals[0].type).toBe('institutional');
    expect(signals[0].strength).toBeGreaterThanOrEqual(10);
    expect(signals[0].strength).toBeLessThanOrEqual(100);
    expect(signals[0].metadata?.newPositions).toBe(2);
  });

  it('scores higher with notable institutions increasing', () => {
    const baseHolders = [
      makeHolder({ holder: 'Random Fund', shares: 50000, change: 5000 }),
    ];
    const notableHolders = [
      makeHolder({ holder: 'BlackRock Inc', shares: 50000, change: 5000 }),
    ];

    const baseSignals = detectInstitutionalSignals(baseHolders);
    const notableSignals = detectInstitutionalSignals(notableHolders);

    // Both should produce signals
    expect(baseSignals).toHaveLength(1);
    expect(notableSignals).toHaveLength(1);
    // Notable institution should score higher
    expect(notableSignals[0].strength).toBeGreaterThan(baseSignals[0].strength);
  });

  it('scores higher with more institutions increasing vs decreasing', () => {
    const mixed = [
      makeHolder({ holder: 'Fund A', change: 5000 }),
      makeHolder({ holder: 'Fund B', change: -3000 }),
    ];
    const allIncreasing = [
      makeHolder({ holder: 'Fund A', change: 5000 }),
      makeHolder({ holder: 'Fund B', change: 8000 }),
    ];

    const mixedSignals = detectInstitutionalSignals(mixed);
    const allIncSignals = detectInstitutionalSignals(allIncreasing);

    expect(allIncSignals).toHaveLength(1);
    expect(allIncSignals[0].strength).toBeGreaterThan(
      mixedSignals.length > 0 ? mixedSignals[0].strength : 0,
    );
  });

  it('strength is clamped to 0-100 even with max signals', () => {
    const holders = [
      makeHolder({ holder: 'BlackRock Inc', shares: 10000, change: 10000 }),
      makeHolder({ holder: 'Vanguard Group', shares: 20000, change: 20000 }),
      makeHolder({ holder: 'Fidelity Investments', shares: 15000, change: 15000 }),
      makeHolder({ holder: 'ARK Invest Fund', shares: 12000, change: 12000 }),
      makeHolder({ holder: 'Goldman Sachs Asset', shares: 8000, change: 8000 }),
    ];
    const signals = detectInstitutionalSignals(holders);
    expect(signals).toHaveLength(1);
    expect(signals[0].strength).toBeLessThanOrEqual(100);
    expect(signals[0].strength).toBeGreaterThanOrEqual(0);
  });

  it('includes correct signal fields', () => {
    const holders = [
      makeHolder({ holder: 'Test Fund', shares: 50000, change: 10000, dateReported: '2026-02-01' }),
    ];
    const signals = detectInstitutionalSignals(holders);
    expect(signals).toHaveLength(1);

    const s = signals[0];
    expect(s.type).toBe('institutional');
    expect(s.title).toBe('Institutional Accumulation');
    expect(s.detectedAt).toBe('2026-02-01');
    expect(typeof s.description).toBe('string');
    expect(s.description.length).toBeGreaterThan(0);
  });

  it('handles multiple notable institutions in description', () => {
    const holders = [
      makeHolder({ holder: 'BlackRock Fund Advisors', change: 5000 }),
      makeHolder({ holder: 'Vanguard Total Stock', change: 8000 }),
    ];
    const signals = detectInstitutionalSignals(holders);
    expect(signals).toHaveLength(1);
    expect(signals[0].description).toContain('notable');
    expect(signals[0].metadata?.notableIncreasers).toHaveLength(2);
  });

  it('uses latest dateReported as detectedAt', () => {
    const holders = [
      makeHolder({ holder: 'Fund A', change: 5000, dateReported: '2026-01-01' }),
      makeHolder({ holder: 'Fund B', change: 3000, dateReported: '2026-02-15' }),
    ];
    const signals = detectInstitutionalSignals(holders);
    expect(signals).toHaveLength(1);
    expect(signals[0].detectedAt).toBe('2026-02-15');
  });
});
