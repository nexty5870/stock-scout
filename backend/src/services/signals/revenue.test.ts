import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGetIncomeStatement } = vi.hoisted(() => {
  const mockGetIncomeStatement = vi.fn();
  return { mockGetIncomeStatement };
});

vi.mock('../../lib/fmp-client.js', () => ({
  FMPClient: vi.fn(() => ({
    getIncomeStatement: mockGetIncomeStatement,
  })),
}));

import { detectRevenueSignal } from './revenue.js';

function makeStatements(revenues: number[]): { date: string; revenue: number }[] {
  // revenues: newest first (FMP order)
  return revenues.map((r, i) => ({
    date: `2025-Q${4 - i}`,
    revenue: r,
  }));
}

describe('detectRevenueSignal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns strength 0 for insufficient data (< 3 quarters)', async () => {
    mockGetIncomeStatement.mockResolvedValue([
      { date: '2025-Q4', revenue: 100 },
    ]);
    const result = await detectRevenueSignal('AAPL');
    expect(result.strength).toBe(0);
    expect(result.signal).toBe('revenue');
    expect(result.description).toContain('Insufficient');
  });

  it('returns strength 0 for null/empty response', async () => {
    mockGetIncomeStatement.mockResolvedValue([]);
    const result = await detectRevenueSignal('AAPL');
    expect(result.strength).toBe(0);
  });

  it('returns strength 0 for declining revenue', async () => {
    // Newest first: 80, 90, 100 → chronological: 100, 90, 80 → growth: -10%, -11.1%
    mockGetIncomeStatement.mockResolvedValue(
      makeStatements([80, 90, 100]),
    );
    const result = await detectRevenueSignal('TEST');
    expect(result.strength).toBe(0);
    expect(result.description).toContain('declining');
  });

  it('returns strength 40 for steady positive growth (not accelerating)', async () => {
    // Newest first: 130, 120, 100 → chrono: 100, 120, 130 → growth: +20%, +8.3%
    // currentGrowth=8.3 > 0 but < previousGrowth=20 → steady = 40
    mockGetIncomeStatement.mockResolvedValue(
      makeStatements([130, 120, 100]),
    );
    const result = await detectRevenueSignal('TEST');
    expect(result.strength).toBe(40);
    expect(result.description).toContain('Steady');
  });

  it('returns strength 70 for accelerating growth', async () => {
    // Newest first: 140, 115, 100 → chrono: 100, 115, 140 → growth: +15%, +21.7%
    // Wait, 21.7 > 20 AND accelerating → that's strong acceleration (100)
    // Let's do: 100, 110, 125 → chrono: 125, 110, 100 → no wait, newest first
    // Newest first: 125, 110, 100 → chrono: 100, 110, 125 → growth: +10%, +13.6%
    // currentGrowth=13.6, previousGrowth=10 → accelerating, <=20 → 70
    mockGetIncomeStatement.mockResolvedValue(
      makeStatements([125, 110, 100]),
    );
    const result = await detectRevenueSignal('TEST');
    expect(result.strength).toBe(70);
    expect(result.description).toContain('accelerating');
  });

  it('returns strength 100 for strong acceleration (>20% QoQ)', async () => {
    // Newest first: 150, 110, 100 → chrono: 100, 110, 150 → growth: +10%, +36.4%
    // currentGrowth=36.4 > 20 AND accelerating → 100
    mockGetIncomeStatement.mockResolvedValue(
      makeStatements([150, 110, 100]),
    );
    const result = await detectRevenueSignal('TEST');
    expect(result.strength).toBe(100);
    expect(result.description).toContain('Strong');
  });

  it('returns correct signal type and structure', async () => {
    mockGetIncomeStatement.mockResolvedValue(
      makeStatements([150, 110, 100]),
    );
    const result = await detectRevenueSignal('NVDA');
    expect(result.signal).toBe('revenue');
    expect(result.symbol).toBe('NVDA');
    expect(result.detectedAt).toBeTruthy();
    expect(result.details).toBeDefined();
    expect(typeof result.details.currentQoQGrowth).toBe('number');
  });

  it('handles more than 3 quarters correctly', async () => {
    // 8 quarters newest first: strong growth acceleration pattern
    const revenues = [200, 160, 130, 110, 100, 95, 92, 90];
    mockGetIncomeStatement.mockResolvedValue(
      makeStatements(revenues),
    );
    const result = await detectRevenueSignal('TEST');
    // Should use the most recent pair of growth rates
    expect(result.strength).toBeGreaterThan(0);
    expect((result.details as any).quartersAnalyzed).toBe(8);
  });
});
