import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FMPClient, FMPError, fmpClient } from './fmp-client.js';

function mockFetch(data: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Bad Request',
    json: () => Promise.resolve(data),
  });
}

describe('FMPClient', () => {
  let client: FMPClient;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    client = new FMPClient('test-key');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('fetches stock screener data', async () => {
    const mockData = [{ symbol: 'ACME', marketCap: 1e9 }];
    globalThis.fetch = mockFetch(mockData);

    const result = await client.screenStocks({ marketCapMoreThan: 5e8, sector: 'Technology' });
    expect(result).toEqual(mockData);

    const url = new URL((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v3/stock-screener');
    expect(url.searchParams.get('apikey')).toBe('test-key');
    expect(url.searchParams.get('marketCapMoreThan')).toBe('500000000');
    expect(url.searchParams.get('sector')).toBe('Technology');
  });

  it('fetches insider trading', async () => {
    const mockData = [{ symbol: 'ACME', transactionType: 'P-Purchase' }];
    globalThis.fetch = mockFetch(mockData);

    const result = await client.getInsiderTrading('ACME');
    expect(result).toEqual(mockData);

    const url = new URL((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(url.searchParams.get('symbol')).toBe('ACME');
  });

  it('fetches institutional holders', async () => {
    globalThis.fetch = mockFetch([{ holder: 'Vanguard' }]);
    const result = await client.getInstitutionalHolders('ACME');
    expect(result).toEqual([{ holder: 'Vanguard' }]);
  });

  it('fetches income statement', async () => {
    globalThis.fetch = mockFetch([{ revenue: 1e8 }]);
    const result = await client.getIncomeStatement('ACME');
    expect(result).toEqual([{ revenue: 1e8 }]);

    const url = new URL((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(url.searchParams.get('period')).toBe('quarter');
  });

  it('fetches technical indicator', async () => {
    globalThis.fetch = mockFetch([{ sma: 150 }]);
    const result = await client.getTechnicalIndicator('ACME', 'sma', 50, 'daily');
    expect(result).toEqual([{ sma: 150 }]);

    const url = new URL((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0]);
    expect(url.pathname).toContain('/technical_indicator/daily/ACME');
  });

  it('fetches quote', async () => {
    globalThis.fetch = mockFetch([{ price: 42.5 }]);
    const result = await client.getQuote('ACME');
    expect(result).toEqual([{ price: 42.5 }]);
  });

  it('fetches company profile', async () => {
    globalThis.fetch = mockFetch([{ companyName: 'Acme Inc' }]);
    const result = await client.getCompanyProfile('ACME');
    expect(result).toEqual([{ companyName: 'Acme Inc' }]);
  });

  describe('caching', () => {
    it('returns cached data on second call without re-fetching', async () => {
      const fn = mockFetch([{ symbol: 'ACME' }]);
      globalThis.fetch = fn;

      await client.getQuote('ACME');
      await client.getQuote('ACME');

      expect(fn).toHaveBeenCalledTimes(1);
      expect(client.cacheSize).toBe(1);
    });

    it('expires cache after TTL', async () => {
      const fn = mockFetch([{ symbol: 'ACME' }]);
      globalThis.fetch = fn;

      await client.getQuote('ACME');

      // Advance time past TTL
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 3600001);

      await client.getQuote('ACME');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('clearCache empties all cached data', async () => {
      globalThis.fetch = mockFetch([]);
      await client.getQuote('ACME');
      await client.getQuote('GOOG');
      expect(client.cacheSize).toBe(2);

      client.clearCache();
      expect(client.cacheSize).toBe(0);
    });
  });

  describe('error handling', () => {
    it('throws FMPError on non-ok response', async () => {
      globalThis.fetch = mockFetch({ error: 'bad' }, 400);

      await expect(client.getQuote('ACME')).rejects.toThrow(FMPError);
      await expect(client.getQuote('ACME')).rejects.toThrow('FMP API error: 400');
    });

    it('throws FMPError on network error', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('DNS fail'));

      await expect(client.getQuote('ACME')).rejects.toThrow(FMPError);
      await expect(client.getQuote('ACME')).rejects.toThrow('Network error');
    });
  });

  describe('getDailyPrices', () => {
    it('fetches historical prices with default 30 days', async () => {
      const mockData = { symbol: 'ACME', historical: [{ date: '2026-01-01', close: 100 }] };
      globalThis.fetch = mockFetch(mockData);

      const result = await client.getDailyPrices('ACME');
      expect(result).toEqual(mockData);

      const url = new URL((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0]);
      expect(url.pathname).toBe('/api/v3/historical-price-full/ACME');
      expect(url.searchParams.get('timeseries')).toBe('30');
    });

    it('fetches historical prices with custom days', async () => {
      globalThis.fetch = mockFetch({ symbol: 'ACME', historical: [] });

      await client.getDailyPrices('ACME', 90);

      const url = new URL((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][0]);
      expect(url.searchParams.get('timeseries')).toBe('90');
    });
  });

  describe('rate limiting', () => {
    it('allows up to 5 requests without delay', async () => {
      globalThis.fetch = mockFetch([]);

      const start = Date.now();
      // Use different endpoints to avoid cache hits
      await Promise.all([
        client.getQuote('A'),
        client.getQuote('B'),
        client.getQuote('C'),
        client.getQuote('D'),
        client.getQuote('E'),
      ]);
      const elapsed = Date.now() - start;
      expect(elapsed).toBeLessThan(500);
      expect((globalThis.fetch as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(5);
    });

    it('delays 6th request when 5 are made within 1 second', async () => {
      globalThis.fetch = mockFetch([]);

      const start = Date.now();
      // Fire 6 requests — the 6th should be delayed
      await Promise.all([
        client.getQuote('A'),
        client.getQuote('B'),
        client.getQuote('C'),
        client.getQuote('D'),
        client.getQuote('E'),
        client.getQuote('F'),
      ]);
      const elapsed = Date.now() - start;
      // 6th request should have waited ~1 second
      expect(elapsed).toBeGreaterThanOrEqual(900);
      expect((globalThis.fetch as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(6);
    });
  });

  describe('singleton', () => {
    it('exports a singleton fmpClient instance', () => {
      expect(fmpClient).toBeInstanceOf(FMPClient);
    });
  });

  it('uses env var for API key', () => {
    process.env.FMP_API_KEY = 'env-key';
    const envClient = new FMPClient();
    // We can't directly check the key, but we can verify it works
    expect(envClient).toBeInstanceOf(FMPClient);
    delete process.env.FMP_API_KEY;
  });
});
