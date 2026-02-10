// Shared type definitions for Stock Scout backend
// These types match the frontend contract exactly

export type SignalType = 'insider' | 'institutional' | 'volume' | 'revenue' | 'technical';

export interface Stock {
  symbol: string;
  name: string;
  sector: string;
  marketCap: number;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
}

export interface Signal {
  type: SignalType;
  strength: number;
  title: string;
  description: string;
  detectedAt: string;
  metadata?: Record<string, unknown>;
}

export interface ScoutResult {
  stock: Stock;
  signals: Signal[];
  scoutScore: number;
  breakdown: Record<SignalType, number>;
}

export interface ScanResponse {
  results: ScoutResult[];
  lastScanned: string;
  universeSize: number;
}

export interface IncomeStatementData {
  date: string;
  revenue: number;
  grossProfit: number;
  grossProfitRatio: number;
  operatingIncome: number;
  operatingIncomeRatio: number;
  netIncome: number;
  netIncomeRatio: number;
  eps: number;
  epsdiluted: number;
}

export interface PricePoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface StockDetail {
  stock: Stock;
  signals: Signal[];
  scoutScore: number;
  breakdown: Record<SignalType, number>;
  financials: IncomeStatementData[];
  priceHistory: PricePoint[];
}
