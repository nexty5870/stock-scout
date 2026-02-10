import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Stock, Signal, ScoutResult, ScanResponse, StockDetail, SignalType } from './types.ts';

describe('Shared Types', () => {
  it('Stock interface has correct shape', () => {
    const stock: Stock = {
      symbol: 'AAPL',
      name: 'Apple Inc.',
      sector: 'Technology',
      marketCap: 3000000000000,
      price: 195.5,
      change: 2.3,
      volume: 45000000,
    };
    assert.equal(stock.symbol, 'AAPL');
    assert.equal(typeof stock.name, 'string');
    assert.equal(typeof stock.marketCap, 'number');
    assert.equal(typeof stock.price, 'number');
    assert.equal(typeof stock.change, 'number');
    assert.equal(typeof stock.volume, 'number');
  });

  it('Signal interface has correct shape', () => {
    const signal: Signal = {
      type: 'insider',
      strength: 85,
      description: 'CEO bought 10,000 shares',
      date: '2026-02-10',
    };
    assert.equal(signal.type, 'insider');
    assert.equal(typeof signal.strength, 'number');
    assert.equal(typeof signal.description, 'string');
    assert.equal(typeof signal.date, 'string');
  });

  it('Signal type is constrained to valid values', () => {
    const validTypes: SignalType[] = ['insider', 'institutional', 'volume', 'revenue', 'technical'];
    assert.equal(validTypes.length, 5);
    validTypes.forEach(t => assert.equal(typeof t, 'string'));
  });

  it('ScoutResult interface has correct shape', () => {
    const result: ScoutResult = {
      stock: { symbol: 'MSFT', name: 'Microsoft', sector: 'Technology', marketCap: 2800000000000, price: 420, change: -1.2, volume: 22000000 },
      signals: [{ type: 'volume', strength: 70, description: 'Unusual volume spike', date: '2026-02-10' }],
      scoutScore: 75,
      breakdown: { insider: 0, institutional: 10, volume: 70, revenue: 0, technical: 0 },
    };
    assert.equal(result.scoutScore, 75);
    assert.equal(result.signals.length, 1);
    assert.equal(typeof result.breakdown.insider, 'number');
  });

  it('ScanResponse interface has correct shape', () => {
    const response: ScanResponse = {
      results: [],
      lastScanned: '2026-02-10T14:00:00Z',
      universeSize: 150,
    };
    assert.equal(Array.isArray(response.results), true);
    assert.equal(typeof response.lastScanned, 'string');
    assert.equal(typeof response.universeSize, 'number');
  });

  it('StockDetail interface has correct shape', () => {
    const detail: StockDetail = {
      stock: { symbol: 'GOOG', name: 'Alphabet', sector: 'Technology', marketCap: 1900000000000, price: 175, change: 0.5, volume: 18000000 },
      signals: [],
      financials: [{ date: '2025-12-31', revenue: 100000000000, netIncome: 25000000000, grossProfit: 60000000000, operatingIncome: 30000000000, eps: 8.5 }],
      priceHistory: [{ date: '2026-02-10', open: 174, high: 176, low: 173, close: 175, volume: 18000000 }],
    };
    assert.equal(detail.financials.length, 1);
    assert.equal(detail.priceHistory.length, 1);
    assert.equal(detail.stock.symbol, 'GOOG');
  });
});
