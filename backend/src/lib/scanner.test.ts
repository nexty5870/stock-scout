import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Scanner } from './scanner.js';
import { FMPClient } from './fmp-client.js';

// Mock FMP client
function createMockFMPClient() {
  const client = new FMPClient();

  vi.spyOn(client, 'screenStocks').mockResolvedValue([
    {
      symbol: 'ACME',
      companyName: 'Acme Corp',
      sector: 'Technology',
      marketCap: 2_000_000_000,
      price: 50,
      change: 1.5,
      changesPercentage: 3.1,
      volume: 500000,
    },
    {
      symbol: 'BETA',
      companyName: 'Beta Inc',
      sector: 'Technology',
      marketCap: 1_000_000_000,
      price: 25,
      change: -0.5,
      changesPercentage: -2.0,
      volume: 200000,
    },
  ]);

  // Insider: ACME has cluster buys, BETA has nothing
  vi.spyOn(client, 'getInsiderTrading').mockImplementation(async (symbol: string) => {
    if (symbol === 'ACME') {
      const baseDate = new Date();
      return [
        { transactionType: 'P-Purchase', securitiesTransacted: 50000, price: 48, filingDate: baseDate.toISOString().split('T')[0] },
        { transactionType: 'P-Purchase', securitiesTransacted: 30000, price: 49, filingDate: baseDate.toISOString().split('T')[0] },
        { transactionType: 'P-Purchase', securitiesTransacted: 20000, price: 47, filingDate: baseDate.toISOString().split('T')[0] },
      ];
    }
    return [];
  });

  vi.spyOn(client, 'getInstitutionalHolders').mockResolvedValue([]);
  vi.spyOn(client, 'getIncomeStatement').mockResolvedValue([]);

  vi.spyOn(client, 'getQuote').mockImplementation(async (symbol: string) => {
    if (symbol === 'ACME') {
      return [{ volume: 1000000, avgVolume: 400000 }];
    }
    return [{ volume: 200000, avgVolume: 200000 }];
  });

  vi.spyOn(client, 'getTechnicalIndicator').mockResolvedValue([]);

  return client;
}

describe('Scanner', () => {
  let mockClient: FMPClient;
  let scanner: Scanner;

  beforeEach(() => {
    mockClient = createMockFMPClient();
    scanner = new Scanner(mockClient);
  });

  it('should call screenStocks with correct params', async () => {
    await scanner.scan();
    expect(mockClient.screenStocks).toHaveBeenCalledWith({
      marketCapMoreThan: 500_000_000,
      marketCapLowerThan: 10_000_000_000,
      sector: 'Technology',
    });
  });

  it('should return ScanResponse with correct structure', async () => {
    const result = await scanner.scan();
    expect(result).toHaveProperty('results');
    expect(result).toHaveProperty('lastScanned');
    expect(result).toHaveProperty('universeSize');
    expect(result.universeSize).toBe(2);
    expect(Array.isArray(result.results)).toBe(true);
  });

  it('should return results sorted by scoutScore descending', async () => {
    const result = await scanner.scan();
    for (let i = 1; i < result.results.length; i++) {
      expect(result.results[i - 1].scoutScore).toBeGreaterThanOrEqual(result.results[i].scoutScore);
    }
  });

  it('should run all signal detectors on each stock', async () => {
    await scanner.scan();
    // Each stock gets: insiderTrading, institutionalHolders, incomeStatement, quote, 3x technicalIndicator
    expect(mockClient.getInsiderTrading).toHaveBeenCalledTimes(2);
    expect(mockClient.getInstitutionalHolders).toHaveBeenCalledTimes(2);
    expect(mockClient.getIncomeStatement).toHaveBeenCalledTimes(2);
    expect(mockClient.getQuote).toHaveBeenCalledTimes(2);
    // 3 technical indicator calls per stock (sma50, sma200, rsi)
    expect(mockClient.getTechnicalIndicator).toHaveBeenCalledTimes(6);
  });

  it('should include scoutScore and breakdown in each result', async () => {
    const result = await scanner.scan();
    for (const r of result.results) {
      expect(typeof r.scoutScore).toBe('number');
      expect(r.scoutScore).toBeGreaterThanOrEqual(0);
      expect(r.scoutScore).toBeLessThanOrEqual(100);
      expect(r.breakdown).toHaveProperty('insider');
      expect(r.breakdown).toHaveProperty('institutional');
      expect(r.breakdown).toHaveProperty('volume');
      expect(r.breakdown).toHaveProperty('revenue');
      expect(r.breakdown).toHaveProperty('technical');
    }
  });

  it('should map stock data correctly', async () => {
    const result = await scanner.scan();
    const acme = result.results.find(r => r.stock.symbol === 'ACME');
    expect(acme).toBeDefined();
    expect(acme!.stock.name).toBe('Acme Corp');
    expect(acme!.stock.marketCap).toBe(2_000_000_000);
    expect(acme!.stock.price).toBe(50);
  });

  it('should cache results for 1 hour', async () => {
    const result1 = await scanner.scan();
    const result2 = await scanner.scan();
    // Second call should return same object (cached)
    expect(result1).toBe(result2);
    // screenStocks should only be called once
    expect(mockClient.screenStocks).toHaveBeenCalledTimes(1);
  });

  it('should invalidate cache after 1 hour', async () => {
    const result1 = await scanner.scan();

    // Fast-forward time past cache TTL
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61 * 60 * 1000);

    const result2 = await scanner.scan();
    // Should have made a second call
    expect(mockClient.screenStocks).toHaveBeenCalledTimes(2);
    expect(result1).not.toBe(result2);

    vi.restoreAllMocks();
  });

  it('should clear cache when clearCache is called', async () => {
    await scanner.scan();
    scanner.clearCache();
    await scanner.scan();
    expect(mockClient.screenStocks).toHaveBeenCalledTimes(2);
  });

  it('should handle empty screen results', async () => {
    vi.spyOn(mockClient, 'screenStocks').mockResolvedValue([]);
    const result = await scanner.scan();
    expect(result.results).toHaveLength(0);
    expect(result.universeSize).toBe(0);
  });

  it('should handle FMP API errors gracefully per stock', async () => {
    vi.spyOn(mockClient, 'getInsiderTrading').mockRejectedValue(new Error('API error'));
    // Should not throw - errors are caught per detector
    const result = await scanner.scan();
    expect(result.results.length).toBeGreaterThan(0);
  });

  it('should give ACME higher score than BETA due to insider signals', async () => {
    const result = await scanner.scan();
    const acme = result.results.find(r => r.stock.symbol === 'ACME');
    const beta = result.results.find(r => r.stock.symbol === 'BETA');
    expect(acme).toBeDefined();
    expect(beta).toBeDefined();
    expect(acme!.scoutScore).toBeGreaterThan(beta!.scoutScore);
  });
});
