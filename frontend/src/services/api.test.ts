import { describe, it, expect, vi, beforeEach } from 'vitest';
import { api } from './api.ts';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

beforeEach(() => {
  mockFetch.mockReset();
});

describe('api.scan()', () => {
  it('fetches GET /api/scan and returns ScanResponse', async () => {
    const data = { results: [], lastScanned: '2026-01-01', universeSize: 0 };
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(data) });

    const result = await api.scan();

    expect(mockFetch).toHaveBeenCalledWith('http://localhost:5184/api/scan');
    expect(result).toEqual(data);
  });

  it('throws on non-ok response', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 500 });

    await expect(api.scan()).rejects.toThrow('API error: 500');
  });
});

describe('api.getStock()', () => {
  it('fetches GET /api/stock/:symbol and returns StockDetail', async () => {
    const data = { stock: { symbol: 'AAPL' }, signals: [], financials: [], priceHistory: [] };
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(data) });

    const result = await api.getStock('AAPL');

    expect(mockFetch).toHaveBeenCalledWith('http://localhost:5184/api/stock/AAPL');
    expect(result).toEqual(data);
  });

  it('encodes special characters in symbol', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });

    await api.getStock('BRK.B');

    expect(mockFetch).toHaveBeenCalledWith('http://localhost:5184/api/stock/BRK.B');
  });

  it('throws on non-ok response', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 404 });

    await expect(api.getStock('NOPE')).rejects.toThrow('API error: 404');
  });
});

describe('api.getSignals()', () => {
  it('fetches GET /api/stock/:symbol/signals and returns Signal[]', async () => {
    const data = [{ type: 'insider', strength: 80, description: 'Buy', date: '2026-01-01' }];
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(data) });

    const result = await api.getSignals('MSFT');

    expect(mockFetch).toHaveBeenCalledWith('http://localhost:5184/api/stock/MSFT/signals');
    expect(result).toEqual(data);
  });

  it('throws on non-ok response', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 503 });

    await expect(api.getSignals('MSFT')).rejects.toThrow('API error: 503');
  });
});
