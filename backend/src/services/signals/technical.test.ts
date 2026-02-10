import { describe, it, expect, vi, afterEach } from 'vitest';
import { detectTechnicalSignal } from './technical.js';

function mockFetchSequence(responses: unknown[]) {
  let callIndex = 0;
  return vi.fn().mockImplementation(() => {
    const data = responses[callIndex] ?? [];
    callIndex++;
    return Promise.resolve({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: () => Promise.resolve(data),
    });
  });
}

function makeSmaData(sma: number, volume = 1000000) {
  return [{ date: '2025-01-15', open: 100, high: 105, low: 98, close: 102, volume, sma }];
}

function makeQuote(price: number, volume: number, avgVolume: number) {
  return [{ symbol: 'TEST', price, volume, avgVolume }];
}

let sym = 0;
function nextSym() { return `TECH${++sym}`; }

describe('detectTechnicalSignal', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('returns strength 0 when no indicator data available', async () => {
    // sma50 empty, sma200 empty, quote empty
    globalThis.fetch = mockFetchSequence([[], [], []]);
    const result = await detectTechnicalSignal(nextSym());
    expect(result.signal).toBe('technical');
    expect(result.strength).toBe(0);
    expect(result.description).toContain('Insufficient');
  });

  it('returns strength 30 when price above 50-day SMA only', async () => {
    // price=110, sma50=100, sma200=120 → above 50, below 200, no golden cross
    globalThis.fetch = mockFetchSequence([
      makeSmaData(100),    // sma50
      makeSmaData(120),    // sma200
      makeQuote(110, 500000, 1000000), // price between 50 and 200
    ]);
    const result = await detectTechnicalSignal(nextSym());
    expect(result.strength).toBe(30);
    expect(result.description).toContain('above 50-day SMA only');
  });

  it('returns strength 60 when price above 200-day SMA but no golden cross', async () => {
    // price=130, sma50=100, sma200=120 → above both, but sma50 < sma200 (no golden cross)
    globalThis.fetch = mockFetchSequence([
      makeSmaData(100),    // sma50
      makeSmaData(120),    // sma200
      makeQuote(130, 500000, 1000000),
    ]);
    const result = await detectTechnicalSignal(nextSym());
    expect(result.strength).toBe(60);
    expect(result.description).toContain('above 200-day SMA');
  });

  it('returns strength 80 for golden cross on normal volume', async () => {
    // price=130, sma50=125, sma200=120 → golden cross, volume normal
    globalThis.fetch = mockFetchSequence([
      makeSmaData(125),    // sma50
      makeSmaData(120),    // sma200
      makeQuote(130, 900000, 1000000), // volume below avg*1.2
    ]);
    const result = await detectTechnicalSignal(nextSym());
    expect(result.strength).toBe(80);
    expect(result.description).toContain('Golden cross');
  });

  it('returns strength 100 for golden cross on high volume', async () => {
    // price=130, sma50=125, sma200=120 → golden cross, volume > avg*1.2
    globalThis.fetch = mockFetchSequence([
      makeSmaData(125),    // sma50
      makeSmaData(120),    // sma200
      makeQuote(130, 1500000, 1000000), // 1.5x avg volume
    ]);
    const result = await detectTechnicalSignal(nextSym());
    expect(result.strength).toBe(100);
    expect(result.description).toContain('Golden cross on high volume');
  });

  it('returns strength 0 when price below both SMAs', async () => {
    // price=90, sma50=100, sma200=120
    globalThis.fetch = mockFetchSequence([
      makeSmaData(100),
      makeSmaData(120),
      makeQuote(90, 500000, 1000000),
    ]);
    const result = await detectTechnicalSignal(nextSym());
    expect(result.strength).toBe(0);
    expect(result.description).toContain('No breakout');
  });

  it('handles fetch errors gracefully', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'));
    const result = await detectTechnicalSignal(nextSym());
    expect(result.strength).toBe(0);
    expect(result.description).toContain('Failed to fetch');
  });

  it('returns correct signal type and structure', async () => {
    globalThis.fetch = mockFetchSequence([
      makeSmaData(100),
      makeSmaData(120),
      makeQuote(110, 500000, 1000000),
    ]);
    const result = await detectTechnicalSignal(nextSym());
    expect(result.signal).toBe('technical');
    expect(result.symbol).toMatch(/^TECH/);
    expect(result.detectedAt).toBeTruthy();
    expect(result.details).toBeDefined();
  });
});
