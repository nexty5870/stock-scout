import { describe, it, expect, vi, beforeEach } from 'vitest';
import app from './app.js';

// Mock scanner
vi.mock('./services/scanner.js', () => ({
  scan: vi.fn(),
}));

// Mock scout-score
vi.mock('./services/scout-score.js', () => ({
  calculateScoutScore: vi.fn(),
}));

// Mock fmp-client
vi.mock('./lib/fmp-client.js', () => ({
  FMPClient: vi.fn().mockImplementation(() => ({
    getQuote: vi.fn(),
    getCompanyProfile: vi.fn(),
  })),
}));

import { scan } from './services/scanner.js';
import { calculateScoutScore } from './services/scout-score.js';
import { FMPClient } from './lib/fmp-client.js';

const mockScan = vi.mocked(scan);
const mockCalcScore = vi.mocked(calculateScoutScore);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/health', () => {
  it('returns status ok and timestamp', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.timestamp).toBeDefined();
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
  });

  it('returns JSON content type', async () => {
    const res = await app.request('/api/health');
    expect(res.headers.get('content-type')).toContain('application/json');
  });

  it('includes CORS headers for allowed origin', async () => {
    const res = await app.request('/api/health', {
      headers: { Origin: 'http://localhost:5183' },
    });
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5183');
  });

  it('handles OPTIONS preflight', async () => {
    const res = await app.request('/api/health', {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5183',
        'Access-Control-Request-Method': 'GET',
      },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5183');
  });
});

describe('GET /api/scan', () => {
  it('returns scan results', async () => {
    const mockResponse = {
      results: [{ stock: { symbol: 'AAPL' }, signals: [], scoutScore: 75, breakdown: {} }],
      lastScanned: '2026-01-01T00:00:00.000Z',
      universeSize: 50,
    };
    mockScan.mockResolvedValue(mockResponse as any);

    const res = await app.request('/api/scan');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results).toHaveLength(1);
    expect(body.lastScanned).toBe('2026-01-01T00:00:00.000Z');
    expect(body.universeSize).toBe(50);
  });

  it('returns 500 on scanner error', async () => {
    mockScan.mockRejectedValue(new Error('FMP API down'));

    const res = await app.request('/api/scan');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('FMP API down');
  });
});

describe('GET /api/stock/:symbol', () => {
  it('returns stock detail with signals and score', async () => {
    const mockInstance = {
      getQuote: vi.fn().mockResolvedValue([{ price: 150, symbol: 'AAPL' }]),
      getCompanyProfile: vi.fn().mockResolvedValue([{ companyName: 'Apple Inc' }]),
    };
    vi.mocked(FMPClient).mockImplementation(() => mockInstance as any);

    mockCalcScore.mockResolvedValue({
      signals: [{ type: 'insider', strength: 80, description: 'Buying', date: '2026-01-01' }],
      scoutScore: 72,
      breakdown: { insider: 24, institutional: 20, revenue: 14, volume: 8, technical: 6 },
    } as any);

    const res = await app.request('/api/stock/aapl');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.symbol).toBe('AAPL');
    expect(body.quote.price).toBe(150);
    expect(body.profile.companyName).toBe('Apple Inc');
    expect(body.scoutScore).toBe(72);
    expect(body.signals).toHaveLength(1);
    expect(body.breakdown).toBeDefined();
  });

  it('uppercases symbol', async () => {
    const mockInstance = {
      getQuote: vi.fn().mockResolvedValue([{}]),
      getCompanyProfile: vi.fn().mockResolvedValue([{}]),
    };
    vi.mocked(FMPClient).mockImplementation(() => mockInstance as any);
    mockCalcScore.mockResolvedValue({ signals: [], scoutScore: 0, breakdown: {} } as any);

    await app.request('/api/stock/msft');
    expect(mockCalcScore).toHaveBeenCalledWith('MSFT');
  });

  it('returns 500 on error', async () => {
    const mockInstance = {
      getQuote: vi.fn().mockRejectedValue(new Error('Not found')),
      getCompanyProfile: vi.fn().mockResolvedValue([]),
    };
    vi.mocked(FMPClient).mockImplementation(() => mockInstance as any);
    mockCalcScore.mockResolvedValue({ signals: [], scoutScore: 0, breakdown: {} } as any);

    const res = await app.request('/api/stock/XYZ');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('Not found');
  });
});

describe('GET /api/signals/:symbol', () => {
  it('returns signals and breakdown for symbol', async () => {
    mockCalcScore.mockResolvedValue({
      signals: [
        { type: 'volume', strength: 60, description: 'High volume', date: '2026-01-01' },
      ],
      scoutScore: 55,
      breakdown: { insider: 0, institutional: 15, revenue: 10, volume: 9, technical: 6 },
    } as any);

    const res = await app.request('/api/signals/tsla');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.symbol).toBe('TSLA');
    expect(body.signals).toHaveLength(1);
    expect(body.scoutScore).toBe(55);
    expect(body.breakdown).toBeDefined();
  });

  it('returns 500 on error', async () => {
    mockCalcScore.mockRejectedValue(new Error('Timeout'));

    const res = await app.request('/api/signals/GOOG');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('Timeout');
  });
});
