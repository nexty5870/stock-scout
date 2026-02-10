const BASE_URL = 'https://financialmodelingprep.com/api/v3';
const DEFAULT_API_KEY = '5XKhJCTwnBv0xriTQ0PVzjceEv6MtqXD';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export class FMPError extends Error {
  constructor(
    message: string,
    public status?: number,
    public endpoint?: string,
  ) {
    super(message);
    this.name = 'FMPError';
  }
}

interface CacheEntry<T = unknown> {
  data: T;
  timestamp: number;
}

export class FMPClient {
  private apiKey: string;
  private cache = new Map<string, CacheEntry>();

  constructor(apiKey?: string) {
    this.apiKey = apiKey ?? process.env.FMP_API_KEY ?? DEFAULT_API_KEY;
  }

  private async fetch<T>(endpoint: string, params: Record<string, string> = {}): Promise<T> {
    const cacheKey = `${endpoint}?${JSON.stringify(params)}`;

    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data as T;
    }

    const url = new URL(`${BASE_URL}${endpoint}`);
    url.searchParams.set('apikey', this.apiKey);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }

    let res: Response;
    try {
      res = await globalThis.fetch(url.toString());
    } catch (err) {
      throw new FMPError(
        `Network error fetching ${endpoint}: ${(err as Error).message}`,
        undefined,
        endpoint,
      );
    }

    if (!res.ok) {
      throw new FMPError(
        `FMP API error: ${res.status} ${res.statusText}`,
        res.status,
        endpoint,
      );
    }

    const data = (await res.json()) as T;
    this.cache.set(cacheKey, { data, timestamp: Date.now() });
    return data;
  }

  async screenStocks(params: {
    marketCapMoreThan?: number;
    marketCapLowerThan?: number;
    sector?: string;
    country?: string;
    exchange?: string;
    limit?: number;
  } = {}): Promise<unknown[]> {
    const queryParams: Record<string, string> = {};
    if (params.marketCapMoreThan != null) queryParams.marketCapMoreThan = String(params.marketCapMoreThan);
    if (params.marketCapLowerThan != null) queryParams.marketCapLowerThan = String(params.marketCapLowerThan);
    if (params.sector) queryParams.sector = params.sector;
    if (params.country) queryParams.country = params.country;
    if (params.exchange) queryParams.exchange = params.exchange;
    if (params.limit != null) queryParams.limit = String(params.limit);
    return this.fetch<unknown[]>('/stock-screener', queryParams);
  }

  async getInsiderTrading(symbol: string): Promise<unknown[]> {
    return this.fetch<unknown[]>(`/insider-trading`, { symbol });
  }

  async getInstitutionalHolders(symbol: string): Promise<unknown[]> {
    return this.fetch<unknown[]>(`/institutional-holder/${symbol}`);
  }

  async getIncomeStatement(symbol: string, period: 'annual' | 'quarter' = 'quarter'): Promise<unknown[]> {
    return this.fetch<unknown[]>(`/income-statement/${symbol}`, { period });
  }

  async getTechnicalIndicator(
    symbol: string,
    indicator: string,
    period: number = 50,
    type: string = 'daily',
  ): Promise<unknown[]> {
    return this.fetch<unknown[]>(`/technical_indicator/${type}/${symbol}`, {
      period: String(period),
      type: indicator,
    });
  }

  async getQuote(symbol: string): Promise<unknown[]> {
    return this.fetch<unknown[]>(`/quote/${symbol}`);
  }

  async getDailyPrices(symbol: string, days = 30): Promise<{ historical: unknown[] }> {
    return this.fetch<{ historical: unknown[] }>(`/historical-price-full/${symbol}`, {
      timeseries: String(days),
    });
  }

  async getCompanyProfile(symbol: string): Promise<unknown[]> {
    return this.fetch<unknown[]>(`/profile/${symbol}`);
  }

  clearCache(): void {
    this.cache.clear();
  }

  /** Exposed for testing */
  get cacheSize(): number {
    return this.cache.size;
  }
}
