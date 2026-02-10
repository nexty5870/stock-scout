import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Stock } from '../../../shared/types.js';

const mockScreenStocks = vi.fn();

vi.mock('../lib/fmp-client.js', () => ({
  fmpClient: {
    screenStocks: (...args: unknown[]) => mockScreenStocks(...args),
  },
}));

const { screenMidCapTech } = await import('./screener.js');

describe('screenMidCapTech', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls fmpClient.screenStocks with correct params', async () => {
    mockScreenStocks.mockResolvedValue([]);
    await screenMidCapTech();
    expect(mockScreenStocks).toHaveBeenCalledWith({
      sector: 'Technology',
      marketCapMoreThan: 500_000_000,
      marketCapLowerThan: 10_000_000_000,
      exchange: 'NASDAQ,NYSE',
      country: 'US',
    });
  });

  it('maps FMP response to Stock[]', async () => {
    mockScreenStocks.mockResolvedValue([
      {
        symbol: 'ACME',
        companyName: 'Acme Corp',
        sector: 'Technology',
        marketCap: 2_000_000_000,
        price: 45.5,
        change: 1.2,
        volume: 500000,
      },
    ]);

    const result = await screenMidCapTech();
    expect(result).toEqual<Stock[]>([
      {
        symbol: 'ACME',
        name: 'Acme Corp',
        sector: 'Technology',
        marketCap: 2_000_000_000,
        price: 45.5,
        change: 1.2,
        volume: 500000,
      },
    ]);
  });

  it('handles missing fields with defaults', async () => {
    mockScreenStocks.mockResolvedValue([{ symbol: 'XYZ' }]);
    const result = await screenMidCapTech();
    expect(result[0]).toEqual({
      symbol: 'XYZ',
      name: '',
      sector: '',
      marketCap: 0,
      price: 0,
      change: 0,
      volume: 0,
    });
  });

  it('returns empty array when no results', async () => {
    mockScreenStocks.mockResolvedValue([]);
    const result = await screenMidCapTech();
    expect(result).toEqual([]);
  });
});

describe('GET /api/screener', () => {
  it('returns screener results as JSON', async () => {
    const mockStocks: Stock[] = [
      { symbol: 'TEST', name: 'Test Inc', sector: 'Technology', marketCap: 1e9, price: 50, change: 2, volume: 100000 },
    ];
    mockScreenStocks.mockResolvedValue([
      { symbol: 'TEST', companyName: 'Test Inc', sector: 'Technology', marketCap: 1e9, price: 50, change: 2, volume: 100000 },
    ]);

    const { default: app } = await import('../app.js');
    const res = await app.request('/api/screener');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual(mockStocks);
  });
});
