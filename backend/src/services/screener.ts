import { fmpClient } from '../lib/fmp-client.js';
import type { Stock } from '../../../shared/types.js';

export async function screenMidCapTech(): Promise<Stock[]> {
  const raw = await fmpClient.screenStocks({
    sector: 'Technology',
    marketCapMoreThan: 500_000_000,
    marketCapLowerThan: 10_000_000_000,
    exchange: 'NASDAQ,NYSE',
    country: 'US',
  });

  return (raw as Record<string, unknown>[]).map((item) => ({
    symbol: String(item.symbol ?? ''),
    name: String(item.companyName ?? ''),
    sector: String(item.sector ?? ''),
    marketCap: Number(item.marketCap ?? 0),
    price: Number(item.price ?? 0),
    change: Number(item.change ?? 0),
    volume: Number(item.volume ?? 0),
  }));
}
