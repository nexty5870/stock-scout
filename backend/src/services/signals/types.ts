/**
 * Signal system types for Stock Scout signal detectors.
 */

/** Signal result returned by all signal detectors */
export interface SignalResult {
  signal: string;
  symbol: string;
  strength: number; // 0-100
  description: string;
  detectedAt: string; // ISO timestamp
  details: Record<string, unknown>;
}

// --- FMP response types ---

/** FMP /insider-trading response item */
export interface InsiderTransaction {
  symbol: string;
  transactionDate: string;
  reportingDate: string;
  transactionType: string;
  securitiesOwned: number;
  securitiesTransacted: number;
  price: number;
  typeOfOwner: string;
  reportingName: string;
  link: string;
}

/** FMP /institutional-holder/{symbol} response item */
export interface InstitutionalHolder {
  holder: string;
  shares: number;
  dateReported: string;
  change: number;
  weightPercent: number | null;
}

/** FMP /historical-price-full/{symbol} daily price item */
export interface DailyPrice {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  adjClose: number;
  volume: number;
  unadjustedVolume: number;
  change: number;
  changePercent: number;
  vwap: number;
  label: string;
  changeOverTime: number;
}
