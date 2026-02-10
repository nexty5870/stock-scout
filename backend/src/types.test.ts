import { describe, it, expect } from 'vitest';
import type {
  Stock,
  Signal,
  SignalType,
  ScoutResult,
  ScanResponse,
  IncomeStatementData,
  PricePoint,
  StockDetail,
} from './types.js';

describe('types', () => {
  it('Stock type accepts valid stock data', () => {
    const stock: Stock = {
      symbol: 'ACME',
      name: 'Acme Corp',
      sector: 'Technology',
      marketCap: 2e9,
      price: 45.5,
      change: 1.25,
      changePercent: 2.82,
      volume: 1500000,
    };
    expect(stock.symbol).toBe('ACME');
    expect(stock.marketCap).toBe(2e9);
  });

  it('Signal type accepts valid signal data', () => {
    const signal: Signal = {
      type: 'insider',
      strength: 85,
      title: 'Cluster buying detected',
      description: '3 insiders bought shares in the last 30 days',
      detectedAt: '2026-02-10T22:00:00Z',
      metadata: { buyCount: 3 },
    };
    expect(signal.type).toBe('insider');
    expect(signal.strength).toBe(85);
  });

  it('SignalType covers all detector types', () => {
    const types: SignalType[] = ['insider', 'institutional', 'volume', 'revenue', 'technical'];
    expect(types).toHaveLength(5);
  });

  it('ScoutResult combines stock, signals, and score', () => {
    const result: ScoutResult = {
      stock: {
        symbol: 'ACME',
        name: 'Acme Corp',
        sector: 'Technology',
        marketCap: 2e9,
        price: 45.5,
        change: 1.25,
        changePercent: 2.82,
        volume: 1500000,
      },
      signals: [],
      scoutScore: 72,
      breakdown: { insider: 25, institutional: 20, volume: 12, revenue: 10, technical: 5 },
    };
    expect(result.scoutScore).toBe(72);
    expect(result.breakdown.insider).toBe(25);
  });

  it('ScanResponse wraps results with metadata', () => {
    const response: ScanResponse = {
      results: [],
      lastScanned: '2026-02-10T22:00:00Z',
      universeSize: 150,
    };
    expect(response.universeSize).toBe(150);
    expect(response.results).toEqual([]);
  });

  it('IncomeStatementData holds quarterly financials', () => {
    const data: IncomeStatementData = {
      date: '2025-12-31',
      revenue: 5e8,
      grossProfit: 3e8,
      grossProfitRatio: 0.6,
      operatingIncome: 1e8,
      operatingIncomeRatio: 0.2,
      netIncome: 8e7,
      netIncomeRatio: 0.16,
      eps: 1.5,
      epsdiluted: 1.45,
    };
    expect(data.revenue).toBe(5e8);
    expect(data.grossProfitRatio).toBe(0.6);
  });

  it('PricePoint holds OHLCV data', () => {
    const point: PricePoint = {
      date: '2026-02-10',
      open: 44.0,
      high: 46.0,
      low: 43.5,
      close: 45.5,
      volume: 1500000,
    };
    expect(point.close).toBe(45.5);
  });

  it('StockDetail extends ScoutResult with financials and price history', () => {
    const detail: StockDetail = {
      stock: {
        symbol: 'ACME',
        name: 'Acme Corp',
        sector: 'Technology',
        marketCap: 2e9,
        price: 45.5,
        change: 1.25,
        changePercent: 2.82,
        volume: 1500000,
      },
      signals: [],
      scoutScore: 72,
      breakdown: { insider: 25, institutional: 20, volume: 12, revenue: 10, technical: 5 },
      financials: [],
      priceHistory: [],
    };
    expect(detail.financials).toEqual([]);
    expect(detail.priceHistory).toEqual([]);
  });
});
