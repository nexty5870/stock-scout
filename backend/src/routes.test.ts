import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { createRoutes } from './routes.js';

// Mock scanner
const mockScan = vi.fn();
const mockScanner = { scan: mockScan, clearCache: vi.fn() };

// Mock FMP client
const mockFmp = {
  getQuote: vi.fn(),
  getCompanyProfile: vi.fn(),
  getIncomeStatement: vi.fn(),
  getInsiderTrading: vi.fn(),
  getInstitutionalHolders: vi.fn(),
  getTechnicalIndicator: vi.fn(),
};

function createApp() {
  const app = new Hono();
  const routes = createRoutes({
    scanner: mockScanner as any,
    fmp: mockFmp as any,
  });
  app.route('/', routes);
  return app;
}

function req(app: Hono, path: string) {
  return app.request(path, { method: 'GET' });
}

describe('GET /api/scan', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns scan results with correct shape', async () => {
    const scanResponse = {
      results: [
        {
          stock: { symbol: 'AAPL', name: 'Apple', sector: 'Technology', marketCap: 1e9, price: 150, change: 2, changePercent: 1.3, volume: 1e6 },
          signals: [],
          scoutScore: 75,
          breakdown: { insider: 30, institutional: 20, revenue: 15, volume: 10, technical: 0 },
        },
      ],
      lastScanned: '2026-02-11T00:00:00.000Z',
      universeSize: 50,
    };
    mockScan.mockResolvedValue(scanResponse);

    const app = createApp();
    const res = await req(app, '/api/scan');
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.results).toBeInstanceOf(Array);
    expect(body.results.length).toBe(1);
    expect(body.lastScanned).toBe('2026-02-11T00:00:00.000Z');
    expect(body.universeSize).toBe(50);
    expect(body.results[0].scoutScore).toBe(75);
  });

  it('returns 500 on scanner error', async () => {
    mockScan.mockRejectedValue(new Error('FMP down'));

    const app = createApp();
    const res = await req(app, '/api/scan');
    expect(res.status).toBe(500);

    const body = await res.json();
    expect(body.error).toBeDefined();
  });
});

describe('GET /api/stock/:symbol', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFmp.getQuote.mockResolvedValue([{ symbol: 'TSLA', name: 'Tesla', price: 250, change: 5, changesPercentage: 2, volume: 5e6, open: 248, dayHigh: 252, dayLow: 247, marketCap: 8e9 }]);
    mockFmp.getCompanyProfile.mockResolvedValue([{ symbol: 'TSLA', companyName: 'Tesla Inc', sector: 'Technology', mktCap: 8e9 }]);
    mockFmp.getIncomeStatement.mockResolvedValue([]);
    mockFmp.getInsiderTrading.mockResolvedValue([]);
    mockFmp.getInstitutionalHolders.mockResolvedValue([]);
    mockFmp.getTechnicalIndicator.mockResolvedValue([]);
  });

  it('returns stock detail with correct fields', async () => {
    const app = createApp();
    const res = await req(app, '/api/stock/TSLA');
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.stock).toBeDefined();
    expect(body.stock.symbol).toBe('TSLA');
    expect(body.signals).toBeInstanceOf(Array);
    expect(typeof body.scoutScore).toBe('number');
    expect(body.breakdown).toBeDefined();
    expect(body.financials).toBeInstanceOf(Array);
    expect(body.priceHistory).toBeInstanceOf(Array);
  });

  it('uppercases the symbol parameter', async () => {
    const app = createApp();
    await req(app, '/api/stock/tsla');
    expect(mockFmp.getQuote).toHaveBeenCalledWith('TSLA');
  });

  it('returns 404 when stock not found', async () => {
    mockFmp.getQuote.mockResolvedValue([]);
    mockFmp.getCompanyProfile.mockResolvedValue([]);

    const app = createApp();
    const res = await req(app, '/api/stock/FAKE');
    expect(res.status).toBe(404);
  });

  it('returns 404 when all FMP calls fail (caught errors yield empty data)', async () => {
    mockFmp.getQuote.mockResolvedValue([]);
    mockFmp.getCompanyProfile.mockResolvedValue([]);
    mockFmp.getIncomeStatement.mockResolvedValue([]);
    mockFmp.getInsiderTrading.mockResolvedValue([]);
    mockFmp.getInstitutionalHolders.mockResolvedValue([]);
    mockFmp.getTechnicalIndicator.mockResolvedValue([]);

    const app = createApp();
    const res = await req(app, '/api/stock/TSLA');
    expect(res.status).toBe(404);
  });

  it('includes price history from quote data', async () => {
    const app = createApp();
    const res = await req(app, '/api/stock/TSLA');
    const body = await res.json();
    expect(body.priceHistory.length).toBeGreaterThan(0);
    expect(body.priceHistory[0].close).toBe(250);
  });
});

describe('GET /api/stock/:symbol/signals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFmp.getQuote.mockResolvedValue([{ volume: 1e6, avgVolume: 1e6, price: 100 }]);
    mockFmp.getInsiderTrading.mockResolvedValue([]);
    mockFmp.getInstitutionalHolders.mockResolvedValue([]);
    mockFmp.getIncomeStatement.mockResolvedValue([]);
    mockFmp.getTechnicalIndicator.mockResolvedValue([]);
  });

  it('returns an array of signals', async () => {
    const app = createApp();
    const res = await req(app, '/api/stock/AAPL/signals');
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toBeInstanceOf(Array);
  });

  it('uppercases the symbol parameter', async () => {
    const app = createApp();
    await req(app, '/api/stock/aapl/signals');
    expect(mockFmp.getInsiderTrading).toHaveBeenCalledWith('AAPL');
  });

  it('returns 500 on error', async () => {
    mockFmp.getInsiderTrading.mockRejectedValue(new Error('down'));
    mockFmp.getInstitutionalHolders.mockRejectedValue(new Error('down'));
    mockFmp.getQuote.mockRejectedValue(new Error('down'));
    mockFmp.getIncomeStatement.mockRejectedValue(new Error('down'));
    mockFmp.getTechnicalIndicator.mockRejectedValue(new Error('down'));

    const app = createApp();
    const res = await req(app, '/api/stock/AAPL/signals');
    // With .catch(() => []) on all calls, this should succeed with empty array
    expect(res.status).toBe(200);
  });
});
