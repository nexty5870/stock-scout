import { describe, it, expect } from 'vitest';
import { detectRevenueSignals } from './revenue-detector.js';
import type { IncomeStatementData } from '../types.js';

function makeStatement(overrides: Partial<IncomeStatementData> & { date: string }): IncomeStatementData {
  return {
    revenue: 1_000_000,
    grossProfit: 600_000,
    grossProfitRatio: 0.6,
    operatingIncome: 200_000,
    operatingIncomeRatio: 0.2,
    netIncome: 150_000,
    netIncomeRatio: 0.15,
    eps: 1.5,
    epsdiluted: 1.5,
    ...overrides,
  };
}

describe('detectRevenueSignals', () => {
  it('returns empty array for null/undefined input', () => {
    expect(detectRevenueSignals(null as unknown as IncomeStatementData[])).toEqual([]);
    expect(detectRevenueSignals(undefined as unknown as IncomeStatementData[])).toEqual([]);
  });

  it('returns empty array for fewer than 3 quarters', () => {
    const data = [
      makeStatement({ date: '2025-09-30' }),
      makeStatement({ date: '2025-06-30' }),
    ];
    expect(detectRevenueSignals(data)).toEqual([]);
  });

  it('returns empty array when financials show no positive signals', () => {
    // Flat revenue, flat margins, flat EPS
    const data = [
      makeStatement({ date: '2025-09-30', revenue: 1_000_000, epsdiluted: 1.5 }),
      makeStatement({ date: '2025-06-30', revenue: 1_000_000, epsdiluted: 1.5 }),
      makeStatement({ date: '2025-03-31', revenue: 1_000_000, epsdiluted: 1.5 }),
      makeStatement({ date: '2024-12-31', revenue: 1_000_000, epsdiluted: 1.5 }),
    ];
    expect(detectRevenueSignals(data)).toEqual([]);
  });

  it('detects revenue acceleration', () => {
    // Q3 grew 20% QoQ, Q2 grew 10% QoQ -> accelerating
    const data = [
      makeStatement({ date: '2025-09-30', revenue: 1_440_000 }),
      makeStatement({ date: '2025-06-30', revenue: 1_200_000 }),
      makeStatement({ date: '2025-03-31', revenue: 1_100_000 }),
      makeStatement({ date: '2024-12-31', revenue: 1_000_000 }),
    ];
    const signals = detectRevenueSignals(data);
    expect(signals.length).toBe(1);
    expect(signals[0].type).toBe('revenue');
    expect(signals[0].metadata?.isAccelerating).toBe(true);
    expect(signals[0].strength).toBeGreaterThanOrEqual(10);
    expect(signals[0].strength).toBeLessThanOrEqual(100);
  });

  it('detects improving margins', () => {
    const data = [
      makeStatement({ date: '2025-09-30', grossProfitRatio: 0.65, operatingIncomeRatio: 0.25, netIncomeRatio: 0.20 }),
      makeStatement({ date: '2025-06-30', grossProfitRatio: 0.60, operatingIncomeRatio: 0.20, netIncomeRatio: 0.15 }),
      makeStatement({ date: '2025-03-31', grossProfitRatio: 0.55, operatingIncomeRatio: 0.15, netIncomeRatio: 0.10 }),
    ];
    const signals = detectRevenueSignals(data);
    expect(signals.length).toBe(1);
    expect(signals[0].type).toBe('revenue');
    expect(signals[0].description.toLowerCase()).toContain('margins improving');
  });

  it('detects strong EPS growth', () => {
    const data = [
      makeStatement({ date: '2025-09-30', epsdiluted: 3.0 }),
      makeStatement({ date: '2025-06-30', epsdiluted: 2.0 }),
      makeStatement({ date: '2025-03-31', epsdiluted: 1.5 }),
    ];
    const signals = detectRevenueSignals(data);
    expect(signals.length).toBe(1);
    expect(signals[0].strength).toBeGreaterThanOrEqual(10);
    expect(signals[0].description).toContain('EPS up');
  });

  it('strength is always between 0 and 100', () => {
    // Extremely strong signals across all dimensions
    const data = [
      makeStatement({ date: '2025-09-30', revenue: 10_000_000, grossProfitRatio: 0.9, operatingIncomeRatio: 0.8, netIncomeRatio: 0.7, epsdiluted: 100 }),
      makeStatement({ date: '2025-06-30', revenue: 5_000_000, grossProfitRatio: 0.7, operatingIncomeRatio: 0.5, netIncomeRatio: 0.3, epsdiluted: 10 }),
      makeStatement({ date: '2025-03-31', revenue: 3_000_000, grossProfitRatio: 0.5, operatingIncomeRatio: 0.3, netIncomeRatio: 0.1, epsdiluted: 5 }),
      makeStatement({ date: '2024-12-31', revenue: 2_500_000, grossProfitRatio: 0.4, operatingIncomeRatio: 0.2, netIncomeRatio: 0.05, epsdiluted: 3 }),
    ];
    const signals = detectRevenueSignals(data);
    expect(signals.length).toBe(1);
    expect(signals[0].strength).toBeLessThanOrEqual(100);
    expect(signals[0].strength).toBeGreaterThanOrEqual(0);
  });

  it('returns correct signal shape with metadata', () => {
    const data = [
      makeStatement({ date: '2025-09-30', revenue: 1_500_000, epsdiluted: 2.5 }),
      makeStatement({ date: '2025-06-30', revenue: 1_200_000, epsdiluted: 2.0 }),
      makeStatement({ date: '2025-03-31', revenue: 1_000_000, epsdiluted: 1.5 }),
    ];
    const signals = detectRevenueSignals(data);
    expect(signals.length).toBe(1);
    const s = signals[0];
    expect(s.type).toBe('revenue');
    expect(s.title).toBe('Revenue & Earnings Signal');
    expect(typeof s.description).toBe('string');
    expect(typeof s.detectedAt).toBe('string');
    expect(s.metadata).toBeDefined();
    expect(s.metadata).toHaveProperty('latestRevenueGrowth');
    expect(s.metadata).toHaveProperty('latestEpsGrowth');
    expect(s.metadata).toHaveProperty('quartersAnalyzed');
  });

  it('handles declining revenue with no signal', () => {
    const data = [
      makeStatement({ date: '2025-09-30', revenue: 800_000, grossProfitRatio: 0.5, operatingIncomeRatio: 0.1, netIncomeRatio: 0.05, epsdiluted: 0.5 }),
      makeStatement({ date: '2025-06-30', revenue: 900_000, grossProfitRatio: 0.55, operatingIncomeRatio: 0.15, netIncomeRatio: 0.08, epsdiluted: 0.8 }),
      makeStatement({ date: '2025-03-31', revenue: 1_000_000, grossProfitRatio: 0.6, operatingIncomeRatio: 0.2, netIncomeRatio: 0.12, epsdiluted: 1.0 }),
    ];
    const signals = detectRevenueSignals(data);
    expect(signals).toEqual([]);
  });
});
