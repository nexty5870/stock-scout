import { Hono } from 'hono';
import { Scanner } from './lib/scanner.js';
import { FMPClient } from './lib/fmp-client.js';
import { calculateScoutScore } from './lib/scout-score.js';
import { detectInsiderSignals } from './signals/insider-detector.js';
import { detectInstitutionalSignals } from './signals/institutional-detector.js';
import { detectVolumeSignals } from './signals/volume-detector.js';
import { detectRevenueSignals } from './signals/revenue-detector.js';
import { detectTechnicalSignals } from './signals/technical-detector.js';
import type { Stock, Signal, IncomeStatementData, PricePoint, StockDetail } from './types.js';
import type { QuoteData } from './signals/volume-detector.js';
import type { InsiderTrade } from './signals/insider-detector.js';
import type { InstitutionalHolder } from './signals/institutional-detector.js';
import type { TechnicalData } from './signals/technical-detector.js';

export interface RoutesDeps {
  scanner?: Scanner;
  fmp?: FMPClient;
}

export function createRoutes(deps: RoutesDeps = {}): Hono {
  const router = new Hono();
  const scanner = deps.scanner ?? new Scanner();
  const fmp = deps.fmp ?? new FMPClient();

  // GET /api/scan - run scanner and return results
  router.get('/api/scan', async (c) => {
    try {
      const response = await scanner.scan();
      return c.json(response);
    } catch (err) {
      console.error('Scan error:', err);
      return c.json({ error: 'Failed to run scan' }, 500);
    }
  });

  // GET /api/stock/:symbol - full stock detail
  router.get('/api/stock/:symbol', async (c) => {
    const symbol = c.req.param('symbol').toUpperCase();

    try {
      const [quoteData, profileData, incomeData, insiderData, institutionalData, sma50Data, sma200Data, rsiData] =
        await Promise.all([
          fmp.getQuote(symbol).catch(() => []),
          fmp.getCompanyProfile(symbol).catch(() => []),
          fmp.getIncomeStatement(symbol, 'quarter').catch(() => []),
          fmp.getInsiderTrading(symbol).catch(() => []),
          fmp.getInstitutionalHolders(symbol).catch(() => []),
          fmp.getTechnicalIndicator(symbol, 'sma', 50).catch(() => []),
          fmp.getTechnicalIndicator(symbol, 'sma', 200).catch(() => []),
          fmp.getTechnicalIndicator(symbol, 'rsi', 14).catch(() => []),
        ]);

      const quote = (quoteData as Record<string, unknown>[])[0];
      const profile = (profileData as Record<string, unknown>[])[0];

      if (!quote && !profile) {
        return c.json({ error: `Stock ${symbol} not found` }, 404);
      }

      const source = { ...profile, ...quote } as Record<string, unknown>;
      const stock: Stock = {
        symbol,
        name: String(source.companyName ?? source.name ?? ''),
        sector: String(source.sector ?? ''),
        marketCap: Number(source.mktCap ?? source.marketCap ?? 0),
        price: Number(source.price ?? 0),
        change: Number(source.change ?? 0),
        changePercent: Number(source.changesPercentage ?? source.changePercent ?? 0),
        volume: Number(source.volume ?? 0),
      };

      // Run signal detectors
      const signals: Signal[] = [];
      signals.push(...detectInsiderSignals(insiderData as InsiderTrade[]));
      signals.push(...detectInstitutionalSignals(institutionalData as InstitutionalHolder[]));
      signals.push(...detectVolumeSignals(quote as unknown as QuoteData | null));
      signals.push(...detectRevenueSignals(incomeData as IncomeStatementData[]));
      signals.push(...detectTechnicalSignals({
        sma50: sma50Data as TechnicalData['sma50'],
        sma200: sma200Data as TechnicalData['sma200'],
        rsi: rsiData as TechnicalData['rsi'],
      }));

      const { scoutScore, breakdown } = calculateScoutScore(signals);

      // Map income data to financials
      const financials = (incomeData as IncomeStatementData[]).slice(0, 8);

      // Build price history from quote data (limited without historical endpoint)
      const priceHistory: PricePoint[] = [];
      if (quote) {
        const q = quote as Record<string, unknown>;
        priceHistory.push({
          date: new Date().toISOString().split('T')[0],
          open: Number(q.open ?? q.price ?? 0),
          high: Number(q.dayHigh ?? q.price ?? 0),
          low: Number(q.dayLow ?? q.price ?? 0),
          close: Number(q.price ?? 0),
          volume: Number(q.volume ?? 0),
        });
      }

      const detail: StockDetail = {
        stock,
        signals,
        scoutScore,
        breakdown,
        financials,
        priceHistory,
      };

      return c.json(detail);
    } catch (err) {
      console.error(`Stock detail error for ${symbol}:`, err);
      return c.json({ error: `Failed to fetch stock detail for ${symbol}` }, 500);
    }
  });

  // GET /api/stock/:symbol/signals - just signals for a stock
  router.get('/api/stock/:symbol/signals', async (c) => {
    const symbol = c.req.param('symbol').toUpperCase();

    try {
      const [insiderData, institutionalData, quoteData, incomeData, sma50Data, sma200Data, rsiData] =
        await Promise.all([
          fmp.getInsiderTrading(symbol).catch(() => []),
          fmp.getInstitutionalHolders(symbol).catch(() => []),
          fmp.getQuote(symbol).catch(() => []),
          fmp.getIncomeStatement(symbol, 'quarter').catch(() => []),
          fmp.getTechnicalIndicator(symbol, 'sma', 50).catch(() => []),
          fmp.getTechnicalIndicator(symbol, 'sma', 200).catch(() => []),
          fmp.getTechnicalIndicator(symbol, 'rsi', 14).catch(() => []),
        ]);

      const quote = (quoteData as Record<string, unknown>[])[0] ?? null;

      const signals: Signal[] = [];
      signals.push(...detectInsiderSignals(insiderData as InsiderTrade[]));
      signals.push(...detectInstitutionalSignals(institutionalData as InstitutionalHolder[]));
      signals.push(...detectVolumeSignals(quote as unknown as QuoteData | null));
      signals.push(...detectRevenueSignals(incomeData as IncomeStatementData[]));
      signals.push(...detectTechnicalSignals({
        sma50: sma50Data as TechnicalData['sma50'],
        sma200: sma200Data as TechnicalData['sma200'],
        rsi: rsiData as TechnicalData['rsi'],
      }));

      return c.json(signals);
    } catch (err) {
      console.error(`Signals error for ${symbol}:`, err);
      return c.json({ error: `Failed to fetch signals for ${symbol}` }, 500);
    }
  });

  return router;
}
