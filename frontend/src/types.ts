export interface Stock {
  symbol: string;
  name: string;
  sector: string;
  marketCap: number;
  price: number;
  change: number;
  volume: number;
}

export type SignalType = 'insider' | 'institutional' | 'volume' | 'revenue' | 'technical';

export interface Signal {
  type: SignalType;
  strength: number;
  description: string;
  date: string;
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
  netIncome: number;
  grossProfit: number;
  operatingIncome: number;
  eps: number;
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
  financials: IncomeStatementData[];
  priceHistory: PricePoint[];
}
