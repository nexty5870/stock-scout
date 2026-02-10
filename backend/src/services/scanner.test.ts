import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock dependencies
vi.mock('./screener.js', () => ({
  screenMidCapTech: vi.fn(),
}));

vi.mock('./scout-score.js', () => ({
  calculateScoutScore: vi.fn(),
}));

import { scan, clearScanCache } from './scanner.js';
import { screenMidCapTech } from './screener.js';
import { calculateScoutScore } from './scout-score.js';
import type { Stock } from './screener.js';

const mockScreener = vi.mocked(screenMidCapTech);
const mockScore = vi.mocked(calculateScoutScore);

function makeStock(symbol: string, name = `${symbol} Inc`): Stock {
  return {
    symbol,
    name,
    sector: 'Technology',
    marketCap: 5_000_000_000,
    price: 100,
    change: 1.5,
    volume: 1_000_000,
  };
}

function makeScoreResult(score: number) {
  return {
    signals: [
      { type: 'insider' as const, strength: score, description: 'test', date: new Date().toISOString() },
    ],
    scoutScore: score,
    breakdown: { insider: score * 0.3, institutional: 0, volume: 0, revenue: 0, technical: 0 },
  };
}

describe('scanner', () => {
  beforeEach(() => {
    clearScanCache();
    vi.clearAllMocks();
  });

  it('calls screener and calculateScoutScore for each stock', async () => {
    const stocks = [makeStock('AAAA'), makeStock('BBBB')];
    mockScreener.mockResolvedValue(stocks);
    mockScore.mockResolvedValueOnce(makeScoreResult(80));
    mockScore.mockResolvedValueOnce(makeScoreResult(60));

    const result = await scan();

    expect(mockScreener).toHaveBeenCalledOnce();
    expect(mockScore).toHaveBeenCalledTimes(2);
    expect(mockScore).toHaveBeenCalledWith('AAAA');
    expect(mockScore).toHaveBeenCalledWith('BBBB');
    expect(result.results).toHaveLength(2);
    expect(result.universeSize).toBe(2);
  });

  it('sorts results by scoutScore descending', async () => {
    const stocks = [makeStock('LOW'), makeStock('HIGH'), makeStock('MID')];
    mockScreener.mockResolvedValue(stocks);
    mockScore.mockResolvedValueOnce(makeScoreResult(20));
    mockScore.mockResolvedValueOnce(makeScoreResult(90));
    mockScore.mockResolvedValueOnce(makeScoreResult(50));

    const result = await scan();

    expect(result.results[0].scoutScore).toBe(90);
    expect(result.results[1].scoutScore).toBe(50);
    expect(result.results[2].scoutScore).toBe(20);
  });

  it('includes lastScanned timestamp and universeSize', async () => {
    mockScreener.mockResolvedValue([makeStock('TEST')]);
    mockScore.mockResolvedValue(makeScoreResult(50));

    const before = new Date().toISOString();
    const result = await scan();

    expect(result.lastScanned).toBeDefined();
    expect(new Date(result.lastScanned).getTime()).toBeGreaterThanOrEqual(new Date(before).getTime());
    expect(result.universeSize).toBe(1);
  });

  it('returns cached data on subsequent calls within TTL', async () => {
    mockScreener.mockResolvedValue([makeStock('CACHED')]);
    mockScore.mockResolvedValue(makeScoreResult(70));

    const first = await scan();
    const second = await scan();

    expect(mockScreener).toHaveBeenCalledOnce(); // Only called once
    expect(first).toBe(second); // Same reference
  });

  it('clearScanCache invalidates the cache', async () => {
    mockScreener.mockResolvedValue([makeStock('X')]);
    mockScore.mockResolvedValue(makeScoreResult(40));

    await scan();
    expect(mockScreener).toHaveBeenCalledOnce();

    clearScanCache();
    await scan();
    expect(mockScreener).toHaveBeenCalledTimes(2); // Called again after clear
  });

  it('respects concurrency limit (max 3)', async () => {
    // Create 6 stocks to verify concurrency control
    const stocks = Array.from({ length: 6 }, (_, i) => makeStock(`S${i}`));
    mockScreener.mockResolvedValue(stocks);

    let concurrent = 0;
    let maxConcurrent = 0;

    mockScore.mockImplementation(async () => {
      concurrent++;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await new Promise((r) => setTimeout(r, 10));
      concurrent--;
      return makeScoreResult(50);
    });

    await scan();

    expect(maxConcurrent).toBeLessThanOrEqual(3);
    expect(mockScore).toHaveBeenCalledTimes(6);
  });

  it('returns correct ScanResponse shape', async () => {
    mockScreener.mockResolvedValue([makeStock('SHAPE')]);
    mockScore.mockResolvedValue(makeScoreResult(65));

    const result = await scan();

    expect(result).toHaveProperty('results');
    expect(result).toHaveProperty('lastScanned');
    expect(result).toHaveProperty('universeSize');
    expect(Array.isArray(result.results)).toBe(true);
    expect(result.results[0]).toHaveProperty('stock');
    expect(result.results[0]).toHaveProperty('signals');
    expect(result.results[0]).toHaveProperty('scoutScore');
    expect(result.results[0]).toHaveProperty('breakdown');
  });
});
