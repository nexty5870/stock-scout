import { FMPClient } from './fmp-client.js';
import { calculateScoutScore } from './scout-score.js';
import { detectInsiderSignals } from '../signals/insider-detector.js';
import { detectInstitutionalSignals } from '../signals/institutional-detector.js';
import { detectVolumeSignals } from '../signals/volume-detector.js';
import { detectRevenueSignals } from '../signals/revenue-detector.js';
import { detectTechnicalSignals } from '../signals/technical-detector.js';
import type { Stock, Signal, ScoutResult, ScanResponse, IncomeStatementData } from '../types.js';
import type { QuoteData, HistoricalDataPoint } from '../signals/volume-detector.js';
import type { InsiderTrade } from '../signals/insider-detector.js';
import type { InstitutionalHolder } from '../signals/institutional-detector.js';
import type { TechnicalData } from '../signals/technical-detector.js';

interface CachedScan {
  response: ScanResponse;
  timestamp: number;
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export class Scanner {
  private fmp: FMPClient;
  private cache: CachedScan | null = null;

  constructor(fmpClient?: FMPClient) {
    this.fmp = fmpClient ?? new FMPClient();
  }

  async scan(): Promise<ScanResponse> {
    // Return cached results if still fresh
    if (this.cache && Date.now() - this.cache.timestamp < CACHE_TTL_MS) {
      return this.cache.response;
    }

    // Screen for US tech stocks $500M-$10B market cap
    const screened = await this.fmp.screenStocks({
      marketCapMoreThan: 500_000_000,
      marketCapLowerThan: 10_000_000_000,
      sector: 'Technology',
    }) as Array<Record<string, unknown>>;

    const results: ScoutResult[] = [];

    for (const raw of screened) {
      const symbol = String(raw.symbol ?? '');
      if (!symbol) continue;

      const stock: Stock = {
        symbol,
        name: String(raw.companyName ?? raw.name ?? ''),
        sector: String(raw.sector ?? 'Technology'),
        marketCap: Number(raw.marketCap ?? 0),
        price: Number(raw.price ?? 0),
        change: Number(raw.change ?? 0),
        changePercent: Number(raw.changePercent ?? raw.changesPercentage ?? 0),
        volume: Number(raw.volume ?? 0),
      };

      // Run all 5 signal detectors in parallel
      const [insiderData, institutionalData, incomeData, quoteData, sma50Data, sma200Data, rsiData] =
        await Promise.all([
          this.fmp.getInsiderTrading(symbol).catch(() => []),
          this.fmp.getInstitutionalHolders(symbol).catch(() => []),
          this.fmp.getIncomeStatement(symbol, 'quarter').catch(() => []),
          this.fmp.getQuote(symbol).catch(() => []),
          this.fmp.getTechnicalIndicator(symbol, 'sma', 50).catch(() => []),
          this.fmp.getTechnicalIndicator(symbol, 'sma', 200).catch(() => []),
          this.fmp.getTechnicalIndicator(symbol, 'rsi', 14).catch(() => []),
        ]);

      const signals: Signal[] = [];

      // Insider signals
      const insiderSignals = detectInsiderSignals(insiderData as InsiderTrade[]);
      signals.push(...insiderSignals);

      // Institutional signals
      const institutionalSignals = detectInstitutionalSignals(institutionalData as InstitutionalHolder[]);
      signals.push(...institutionalSignals);

      // Volume signals
      const quote = (quoteData as Record<string, unknown>[])[0] ?? null;
      const volumeSignals = detectVolumeSignals(quote as unknown as QuoteData | null);
      signals.push(...volumeSignals);

      // Revenue signals
      const revenueSignals = detectRevenueSignals(incomeData as IncomeStatementData[]);
      signals.push(...revenueSignals);

      // Technical signals
      const technicalData: TechnicalData = {
        sma50: sma50Data as TechnicalData['sma50'],
        sma200: sma200Data as TechnicalData['sma200'],
        rsi: rsiData as TechnicalData['rsi'],
      };
      const technicalSignals = detectTechnicalSignals(technicalData);
      signals.push(...technicalSignals);

      const { scoutScore, breakdown } = calculateScoutScore(signals);

      results.push({ stock, signals, scoutScore, breakdown });
    }

    // Sort by scoutScore descending
    results.sort((a, b) => b.scoutScore - a.scoutScore);

    const response: ScanResponse = {
      results,
      lastScanned: new Date().toISOString(),
      universeSize: screened.length,
    };

    // Cache the results
    this.cache = { response, timestamp: Date.now() };

    return response;
  }

  clearCache(): void {
    this.cache = null;
  }
}
