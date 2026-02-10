/**
 * Stock Screener — filters the stock universe via FMP stock screener.
 */

import { FMPClient } from '../lib/fmp-client.js';

export interface Stock {
  symbol: string;
  name: string;
  sector: string;
  marketCap: number;
  price: number;
  change: number;
  volume: number;
}

const client = new FMPClient();

interface FMPScreenerResult {
  symbol: string;
  companyName: string;
  sector: string;
  marketCap: number;
  price: number;
  volume: number;
  changes: number;
  exchangeShortName: string;
}

/**
 * Screen for mid-cap tech stocks.
 * Returns a Stock[] suitable for the scanner.
 */
export async function screenMidCapTech(): Promise<Stock[]> {
  const raw = (await client.screenStocks({
    marketCapMoreThan: 2_000_000_000,
    marketCapLowerThan: 20_000_000_000,
    sector: 'Technology',
    exchange: 'NASDAQ',
    limit: 50,
  })) as FMPScreenerResult[];

  return raw.map((r) => ({
    symbol: r.symbol,
    name: r.companyName,
    sector: r.sector ?? 'Technology',
    marketCap: r.marketCap,
    price: r.price,
    change: r.changes ?? 0,
    volume: r.volume ?? 0,
  }));
}
