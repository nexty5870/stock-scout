// Insider trading signal detector
// Analyzes FMP insider trading data and produces signals with strength 0-100

import type { Signal } from '../types.js';

/** Shape of FMP insider trading response items */
export interface InsiderTrade {
  symbol: string;
  filingDate: string;
  transactionDate: string;
  reportingName: string;
  transactionType: string; // 'P-Purchase' | 'S-Sale' | etc
  securitiesOwned: number;
  securitiesTransacted: number;
  price: number;
  typeOfOwner: string;
}

interface TradeAggregation {
  totalBuyValue: number;
  totalSellValue: number;
  buyCount: number;
  sellCount: number;
  uniqueBuyers: Set<string>;
  clusterBuys: number; // distinct insiders buying within 30-day windows
  largestPurchase: number;
  latestDate: string;
}

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const LARGE_PURCHASE_THRESHOLD = 100_000; // $100k
const VERY_LARGE_PURCHASE_THRESHOLD = 1_000_000; // $1M

function isPurchase(txType: string): boolean {
  return txType.toUpperCase().startsWith('P') || txType.toLowerCase().includes('purchase');
}

function isSale(txType: string): boolean {
  return txType.toUpperCase().startsWith('S') || txType.toLowerCase().includes('sale');
}

function aggregateTrades(trades: InsiderTrade[]): TradeAggregation {
  const agg: TradeAggregation = {
    totalBuyValue: 0,
    totalSellValue: 0,
    buyCount: 0,
    sellCount: 0,
    uniqueBuyers: new Set(),
    clusterBuys: 0,
    largestPurchase: 0,
    latestDate: '',
  };

  const buyDates: { date: Date; name: string }[] = [];

  for (const trade of trades) {
    const value = trade.securitiesTransacted * trade.price;
    const date = trade.transactionDate || trade.filingDate;

    if (date > agg.latestDate) agg.latestDate = date;

    if (isPurchase(trade.transactionType)) {
      agg.totalBuyValue += value;
      agg.buyCount++;
      agg.uniqueBuyers.add(trade.reportingName);
      if (value > agg.largestPurchase) agg.largestPurchase = value;
      buyDates.push({ date: new Date(date), name: trade.reportingName });
    } else if (isSale(trade.transactionType)) {
      agg.totalSellValue += value;
      agg.sellCount++;
    }
  }

  // Detect cluster buys: count unique insiders that bought within 30 days of each other
  if (buyDates.length >= 2) {
    buyDates.sort((a, b) => a.date.getTime() - b.date.getTime());
    const clusteredNames = new Set<string>();
    for (let i = 0; i < buyDates.length; i++) {
      for (let j = i + 1; j < buyDates.length; j++) {
        const diff = buyDates[j].date.getTime() - buyDates[i].date.getTime();
        if (diff <= THIRTY_DAYS_MS && buyDates[i].name !== buyDates[j].name) {
          clusteredNames.add(buyDates[i].name);
          clusteredNames.add(buyDates[j].name);
        }
      }
    }
    agg.clusterBuys = clusteredNames.size;
  }

  return agg;
}

/**
 * Analyze insider trading data and return signals.
 * Returns empty array when no significant insider activity is detected.
 */
export function detectInsiderSignals(trades: InsiderTrade[]): Signal[] {
  if (!trades || trades.length === 0) return [];

  // Filter to only trades with valid data
  const validTrades = trades.filter(
    (t) => t.securitiesTransacted > 0 && t.price > 0 && t.transactionType,
  );
  if (validTrades.length === 0) return [];

  const agg = aggregateTrades(validTrades);

  // No buys at all = no insider signal
  if (agg.buyCount === 0) return [];

  // Calculate strength components
  let strength = 0;

  // 1. Net buy vs sell ratio (up to 35 points)
  const totalValue = agg.totalBuyValue + agg.totalSellValue;
  if (totalValue > 0) {
    const buyRatio = agg.totalBuyValue / totalValue;
    // buyRatio of 0.5 = neutral (0pts), 1.0 = all buys (35pts)
    strength += Math.max(0, (buyRatio - 0.5) * 2) * 35;
  }

  // 2. Cluster buys (up to 35 points)
  // 2 insiders = 15pts, 3 = 25pts, 4+ = 35pts
  if (agg.clusterBuys >= 4) {
    strength += 35;
  } else if (agg.clusterBuys >= 3) {
    strength += 25;
  } else if (agg.clusterBuys >= 2) {
    strength += 15;
  }

  // 3. Large purchases (up to 30 points)
  if (agg.largestPurchase >= VERY_LARGE_PURCHASE_THRESHOLD) {
    strength += 30;
  } else if (agg.largestPurchase >= LARGE_PURCHASE_THRESHOLD) {
    strength += 15 + 15 * Math.min(1, (agg.largestPurchase - LARGE_PURCHASE_THRESHOLD) / (VERY_LARGE_PURCHASE_THRESHOLD - LARGE_PURCHASE_THRESHOLD));
  }

  // Clamp to 0-100
  strength = Math.round(Math.min(100, Math.max(0, strength)));

  // If strength is too low, no meaningful signal
  if (strength < 10) return [];

  // Build description
  const parts: string[] = [];
  parts.push(`${agg.buyCount} insider buy(s) totaling $${formatValue(agg.totalBuyValue)}`);
  if (agg.sellCount > 0) {
    parts.push(`${agg.sellCount} sell(s) totaling $${formatValue(agg.totalSellValue)}`);
  }
  if (agg.clusterBuys >= 2) {
    parts.push(`${agg.clusterBuys} insiders bought within 30 days`);
  }
  if (agg.largestPurchase >= LARGE_PURCHASE_THRESHOLD) {
    parts.push(`largest purchase: $${formatValue(agg.largestPurchase)}`);
  }

  return [
    {
      type: 'insider',
      strength,
      title: 'Insider Buying Activity',
      description: parts.join('. '),
      detectedAt: agg.latestDate || new Date().toISOString().split('T')[0],
      metadata: {
        buyCount: agg.buyCount,
        sellCount: agg.sellCount,
        totalBuyValue: agg.totalBuyValue,
        totalSellValue: agg.totalSellValue,
        clusterBuys: agg.clusterBuys,
        largestPurchase: agg.largestPurchase,
        uniqueBuyers: agg.uniqueBuyers.size,
      },
    },
  ];
}

function formatValue(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return value.toFixed(0);
}
