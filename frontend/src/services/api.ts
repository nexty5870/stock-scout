import type { ScanResponse, StockDetail, Signal } from '../types.ts';

const BASE_URL = 'http://localhost:5184';

class ApiClient {
  private async request<T>(path: string): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`);
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    return response.json() as Promise<T>;
  }

  async scan(): Promise<ScanResponse> {
    return this.request<ScanResponse>('/api/scan');
  }

  async getStock(symbol: string): Promise<StockDetail> {
    return this.request<StockDetail>(`/api/stock/${encodeURIComponent(symbol)}`);
  }

  async getSignals(symbol: string): Promise<Signal[]> {
    return this.request<Signal[]>(`/api/stock/${encodeURIComponent(symbol)}/signals`);
  }
}

export const api = new ApiClient();
