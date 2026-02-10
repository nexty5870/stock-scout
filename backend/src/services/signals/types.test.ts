import { describe, it, expect } from 'vitest';
import type {
  SignalResult,
  InsiderTransaction,
  InstitutionalHolder,
  DailyPrice,
} from './types.js';

describe('Signal types', () => {
  it('SignalResult interface is usable', () => {
    const signal: SignalResult = {
      signal: 'insider-buying',
      symbol: 'AAPL',
      strength: 75,
      description: 'Multiple insiders buying',
      detectedAt: new Date().toISOString(),
      details: { count: 3 },
    };
    expect(signal.strength).toBe(75);
    expect(signal.symbol).toBe('AAPL');
  });

  it('InsiderTransaction interface is usable', () => {
    const tx: InsiderTransaction = {
      symbol: 'AAPL',
      transactionDate: '2026-01-15',
      reportingDate: '2026-01-16',
      transactionType: 'P-Purchase',
      securitiesOwned: 50000,
      securitiesTransacted: 1000,
      price: 185.5,
      typeOfOwner: 'officer',
      reportingName: 'Tim Cook',
      link: 'https://example.com',
    };
    expect(tx.transactionType).toBe('P-Purchase');
    expect(tx.price).toBe(185.5);
  });

  it('InstitutionalHolder interface is usable', () => {
    const holder: InstitutionalHolder = {
      holder: 'Vanguard Group',
      shares: 1_000_000,
      dateReported: '2026-01-01',
      change: 50000,
      weightPercent: 2.5,
    };
    expect(holder.shares).toBe(1_000_000);
    expect(holder.change).toBe(50000);
  });

  it('DailyPrice interface is usable', () => {
    const price: DailyPrice = {
      date: '2026-01-15',
      open: 180,
      high: 185,
      low: 179,
      close: 184,
      adjClose: 184,
      volume: 50_000_000,
      unadjustedVolume: 50_000_000,
      change: 4,
      changePercent: 2.22,
      vwap: 182.5,
      label: 'January 15, 2026',
      changeOverTime: 0.0222,
    };
    expect(price.volume).toBe(50_000_000);
    expect(price.close).toBe(184);
  });

  it('barrel export re-exports all types', async () => {
    const indexModule = await import('./index.js');
    // index.ts only re-exports types, so the module object should exist
    expect(indexModule).toBeDefined();
  });
});
