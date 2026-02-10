import { describe, it, expect } from 'vitest';
import { detectInsiderSignals, InsiderTrade } from './insider-detector.js';

function makeTrade(overrides: Partial<InsiderTrade> = {}): InsiderTrade {
  return {
    symbol: 'TEST',
    filingDate: '2026-01-15',
    transactionDate: '2026-01-10',
    reportingName: 'John Doe',
    transactionType: 'P-Purchase',
    securitiesOwned: 10000,
    securitiesTransacted: 1000,
    price: 50,
    typeOfOwner: 'officer',
    ...overrides,
  };
}

describe('detectInsiderSignals', () => {
  it('returns empty array for empty input', () => {
    expect(detectInsiderSignals([])).toEqual([]);
  });

  it('returns empty array for null/undefined input', () => {
    expect(detectInsiderSignals(null as unknown as InsiderTrade[])).toEqual([]);
  });

  it('returns empty array when only sells exist', () => {
    const trades = [makeTrade({ transactionType: 'S-Sale' })];
    expect(detectInsiderSignals(trades)).toEqual([]);
  });

  it('returns empty array for trades with zero price or quantity', () => {
    const trades = [
      makeTrade({ price: 0 }),
      makeTrade({ securitiesTransacted: 0 }),
    ];
    expect(detectInsiderSignals(trades)).toEqual([]);
  });

  it('returns signal with strength 0-100 for a single purchase', () => {
    // Single buy of $50K - moderate value, all buys ratio
    const trades = [makeTrade({ securitiesTransacted: 1000, price: 50 })];
    const signals = detectInsiderSignals(trades);
    // $50K is below large purchase threshold, but buy ratio is 1.0 (35pts)
    // Total ~35, which is >= 10 so should produce signal
    expect(signals).toHaveLength(1);
    expect(signals[0].type).toBe('insider');
    expect(signals[0].strength).toBeGreaterThanOrEqual(0);
    expect(signals[0].strength).toBeLessThanOrEqual(100);
  });

  it('cluster buys increase score', () => {
    // Two different insiders buying within 30 days
    const singleBuyer = [
      makeTrade({ reportingName: 'Alice', transactionDate: '2026-01-10', securitiesTransacted: 2000, price: 100 }),
    ];
    const clusterBuyers = [
      makeTrade({ reportingName: 'Alice', transactionDate: '2026-01-10', securitiesTransacted: 2000, price: 100 }),
      makeTrade({ reportingName: 'Bob', transactionDate: '2026-01-15', securitiesTransacted: 2000, price: 100 }),
    ];
    const single = detectInsiderSignals(singleBuyer);
    const cluster = detectInsiderSignals(clusterBuyers);
    expect(cluster[0].strength).toBeGreaterThan(single[0].strength);
  });

  it('large purchases increase score', () => {
    const small = [makeTrade({ securitiesTransacted: 100, price: 10 })]; // $1K
    const large = [makeTrade({ securitiesTransacted: 10000, price: 100 })]; // $1M
    const smallSignals = detectInsiderSignals(small);
    const largeSignals = detectInsiderSignals(large);
    expect(largeSignals[0].strength).toBeGreaterThan(smallSignals[0].strength);
  });

  it('net buy vs sell ratio affects score', () => {
    // All buys
    const allBuys = [
      makeTrade({ reportingName: 'A', securitiesTransacted: 1000, price: 200 }),
    ];
    // Mixed (equal buy and sell value)
    const mixed = [
      makeTrade({ reportingName: 'A', transactionType: 'P-Purchase', securitiesTransacted: 1000, price: 200 }),
      makeTrade({ reportingName: 'B', transactionType: 'S-Sale', securitiesTransacted: 1000, price: 200 }),
    ];
    const allBuySignals = detectInsiderSignals(allBuys);
    const mixedSignals = detectInsiderSignals(mixed);
    // All buys should score higher than 50/50 mix
    expect(allBuySignals[0].strength).toBeGreaterThan(mixedSignals[0].strength);
  });

  it('returns empty array when no significant activity (very small trades)', () => {
    // A tiny purchase with equal sell - ratio is 0.5, no cluster, no large purchase
    const trades = [
      makeTrade({ transactionType: 'P-Purchase', securitiesTransacted: 1, price: 1 }),
      makeTrade({ transactionType: 'S-Sale', securitiesTransacted: 1, price: 1, reportingName: 'Jane' }),
    ];
    const signals = detectInsiderSignals(trades);
    // Buy ratio = 0.5 -> 0 pts, no cluster (different dates needed? same date but different names)
    // Actually they have the same transactionDate so cluster detection may fire
    // Let's use different dates far apart
    const trades2 = [
      makeTrade({ transactionType: 'P-Purchase', securitiesTransacted: 1, price: 1, transactionDate: '2026-01-01' }),
      makeTrade({ transactionType: 'S-Sale', securitiesTransacted: 1, price: 1, reportingName: 'Jane', transactionDate: '2026-06-01' }),
    ];
    const signals2 = detectInsiderSignals(trades2);
    // buy ratio 0.5 = 0pts, no cluster (only 1 buyer), tiny purchase = 0pts
    expect(signals2).toEqual([]);
  });

  it('strength is clamped to 100 even with extreme values', () => {
    // Max everything: 4+ cluster buyers, very large purchases, all buys
    const trades = [
      makeTrade({ reportingName: 'A', transactionDate: '2026-01-01', securitiesTransacted: 100000, price: 100 }),
      makeTrade({ reportingName: 'B', transactionDate: '2026-01-05', securitiesTransacted: 100000, price: 100 }),
      makeTrade({ reportingName: 'C', transactionDate: '2026-01-10', securitiesTransacted: 100000, price: 100 }),
      makeTrade({ reportingName: 'D', transactionDate: '2026-01-15', securitiesTransacted: 100000, price: 100 }),
    ];
    const signals = detectInsiderSignals(trades);
    expect(signals[0].strength).toBe(100);
  });

  it('signal has correct type and required fields', () => {
    const trades = [makeTrade({ securitiesTransacted: 5000, price: 100 })];
    const signals = detectInsiderSignals(trades);
    expect(signals[0]).toMatchObject({
      type: 'insider',
      title: expect.any(String),
      description: expect.any(String),
      detectedAt: expect.any(String),
    });
    expect(signals[0].metadata).toBeDefined();
  });

  it('handles 3 cluster buyers giving higher score than 2', () => {
    const twoBuyers = [
      makeTrade({ reportingName: 'A', transactionDate: '2026-01-01', securitiesTransacted: 500, price: 10 }),
      makeTrade({ reportingName: 'B', transactionDate: '2026-01-05', securitiesTransacted: 500, price: 10 }),
    ];
    const threeBuyers = [
      makeTrade({ reportingName: 'A', transactionDate: '2026-01-01', securitiesTransacted: 500, price: 10 }),
      makeTrade({ reportingName: 'B', transactionDate: '2026-01-05', securitiesTransacted: 500, price: 10 }),
      makeTrade({ reportingName: 'C', transactionDate: '2026-01-10', securitiesTransacted: 500, price: 10 }),
    ];
    const s2 = detectInsiderSignals(twoBuyers);
    const s3 = detectInsiderSignals(threeBuyers);
    expect(s3[0].strength).toBeGreaterThan(s2[0].strength);
  });
});
