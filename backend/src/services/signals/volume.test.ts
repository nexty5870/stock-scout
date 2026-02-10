import { describe, it, expect, vi, afterEach } from 'vitest';
import { detectVolumeAnomaly, calcStrength } from './volume.js';
import type { DailyPrice } from './types.js';

function mockFetch(data: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    statusText: 'OK',
    json: () => Promise.resolve(data),
  });
}

function makePrice(overrides: Partial<DailyPrice> = {}): DailyPrice {
  return {
    date: '2026-02-01',
    open: 100,
    high: 105,
    low: 95,
    close: 102,
    adjClose: 102,
    volume: 1_000_000,
    unadjustedVolume: 1_000_000,
    change: 2,
    changePercent: 2,
    vwap: 101,
    label: 'Feb 01',
    changeOverTime: 0.02,
    ...overrides,
  };
}

function buildHistorical(latestVolume: number, avgVolume: number, count = 20): { historical: DailyPrice[] } {
  const prices: DailyPrice[] = [];
  // Most recent first (FMP ordering)
  const today = new Date('2026-02-10');
  prices.push(makePrice({ date: today.toISOString().split('T')[0], volume: latestVolume }));
  for (let i = 1; i <= count; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    prices.push(makePrice({ date: d.toISOString().split('T')[0], volume: avgVolume }));
  }
  return { historical: prices };
}

let sym = 0;
function nextSym() { return `VOL${++sym}`; }

describe('calcStrength', () => {
  it('returns 0 below 2x', () => {
    expect(calcStrength(1)).toBe(0);
    expect(calcStrength(1.9)).toBe(0);
  });

  it('returns 50 at 2x', () => {
    expect(calcStrength(2)).toBe(50);
  });

  it('returns ~62 at 2.5x', () => {
    expect(calcStrength(2.5)).toBeCloseTo(62.5, 0);
  });

  it('returns 75 at 3x', () => {
    expect(calcStrength(3)).toBe(75);
  });

  it('returns 100 at 5x', () => {
    expect(calcStrength(5)).toBe(100);
  });

  it('returns 100 at 10x', () => {
    expect(calcStrength(10)).toBe(100);
  });
});

describe('detectVolumeAnomaly', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('returns null when volume is normal (below 2x)', async () => {
    globalThis.fetch = mockFetch(buildHistorical(1_000_000, 1_000_000));
    const result = await detectVolumeAnomaly(nextSym());
    expect(result).toBeNull();
  });

  it('returns strength 50 at 2x average volume', async () => {
    globalThis.fetch = mockFetch(buildHistorical(2_000_000, 1_000_000));
    const result = await detectVolumeAnomaly(nextSym());
    expect(result).not.toBeNull();
    expect(result!.type).toBe('volume');
    expect(result!.strength).toBe(50);
    expect(result!.description).toContain('2.0x');
  });

  it('returns strength 75 at 3x average volume', async () => {
    globalThis.fetch = mockFetch(buildHistorical(3_000_000, 1_000_000));
    const result = await detectVolumeAnomaly(nextSym());
    expect(result!.strength).toBe(75);
    expect(result!.description).toContain('3.0x');
  });

  it('returns strength 100 at 5x+ average volume', async () => {
    globalThis.fetch = mockFetch(buildHistorical(7_000_000, 1_000_000));
    const result = await detectVolumeAnomaly(nextSym());
    expect(result!.strength).toBe(100);
  });

  it('interpolates between thresholds (2.5x → ~63)', async () => {
    globalThis.fetch = mockFetch(buildHistorical(2_500_000, 1_000_000));
    const result = await detectVolumeAnomaly(nextSym());
    expect(result!.strength).toBeGreaterThanOrEqual(62);
    expect(result!.strength).toBeLessThanOrEqual(63);
  });

  it('returns null with insufficient data (< 2 prices)', async () => {
    globalThis.fetch = mockFetch({ historical: [makePrice()] });
    const result = await detectVolumeAnomaly(nextSym());
    expect(result).toBeNull();
  });

  it('returns null with empty historical data', async () => {
    globalThis.fetch = mockFetch({ historical: [] });
    const result = await detectVolumeAnomaly(nextSym());
    expect(result).toBeNull();
  });

  it('includes volume ratio in description', async () => {
    globalThis.fetch = mockFetch(buildHistorical(3_200_000, 1_000_000));
    const result = await detectVolumeAnomaly(nextSym());
    expect(result!.description).toContain('3.2x');
    expect(result!.description).toContain('average');
  });
});
