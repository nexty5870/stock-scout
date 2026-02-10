import { describe, it, expect, vi, afterEach } from 'vitest';
import { detectInsiderBuying } from './insider.js';
import type { InsiderTransaction } from './types.js';

function mockFetch(data: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    statusText: 'OK',
    json: () => Promise.resolve(data),
  });
}

function makeTx(overrides: Partial<InsiderTransaction> = {}): InsiderTransaction {
  const today = new Date();
  return {
    symbol: 'ACME',
    transactionDate: today.toISOString().split('T')[0],
    reportingDate: today.toISOString().split('T')[0],
    transactionType: 'P-Purchase',
    securitiesOwned: 10000,
    securitiesTransacted: 1000,
    price: 50,
    typeOfOwner: 'director',
    reportingName: 'John Doe',
    link: '',
    ...overrides,
  };
}

let sym = 0;
function nextSym() { return `SYM${++sym}`; }

describe('detectInsiderBuying', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('returns null when no purchases found', async () => {
    globalThis.fetch = mockFetch([]);
    const result = await detectInsiderBuying(nextSym());
    expect(result).toBeNull();
  });

  it('returns null when only sells exist', async () => {
    globalThis.fetch = mockFetch([
      makeTx({ transactionType: 'S-Sale' }),
    ]);
    const result = await detectInsiderBuying(nextSym());
    expect(result).toBeNull();
  });

  it('returns strength 30 for single small non-C-suite purchase', async () => {
    globalThis.fetch = mockFetch([makeTx({ securitiesTransacted: 100, price: 10 })]);
    const result = await detectInsiderBuying(nextSym());
    expect(result).not.toBeNull();
    expect(result!.type).toBe('insider');
    expect(result!.strength).toBe(30);
  });

  it('returns strength 50 for single C-suite purchase', async () => {
    globalThis.fetch = mockFetch([
      makeTx({ typeOfOwner: 'CEO', reportingName: 'Jane CEO', securitiesTransacted: 100, price: 10 }),
    ]);
    const result = await detectInsiderBuying(nextSym());
    expect(result).not.toBeNull();
    expect(result!.strength).toBe(50);
    expect(result!.description).toContain('C-suite');
  });

  it('returns strength 100 for cluster + C-suite + large amount', async () => {
    globalThis.fetch = mockFetch([
      makeTx({ reportingName: 'Alice CEO', typeOfOwner: 'CEO', securitiesTransacted: 5000, price: 120 }),
      makeTx({ reportingName: 'Bob CFO', typeOfOwner: 'CFO', securitiesTransacted: 3000, price: 120 }),
      makeTx({ reportingName: 'Carol Director', typeOfOwner: 'director', securitiesTransacted: 2000, price: 120 }),
    ]);
    const result = await detectInsiderBuying(nextSym());
    expect(result).not.toBeNull();
    expect(result!.strength).toBe(100);
    expect(result!.description).toContain('cluster');
    expect(result!.description).toContain('C-suite');
    expect(result!.description).toContain('large total amount');
  });

  it('ignores purchases older than 90 days', async () => {
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 100);
    globalThis.fetch = mockFetch([
      makeTx({ transactionDate: oldDate.toISOString().split('T')[0] }),
    ]);
    const result = await detectInsiderBuying(nextSym());
    expect(result).toBeNull();
  });

  it('returns most recent purchase date', async () => {
    const d1 = new Date();
    const d2 = new Date();
    d2.setDate(d2.getDate() - 10);
    globalThis.fetch = mockFetch([
      makeTx({ transactionDate: d2.toISOString().split('T')[0], reportingName: 'A' }),
      makeTx({ transactionDate: d1.toISOString().split('T')[0], reportingName: 'B' }),
    ]);
    const result = await detectInsiderBuying(nextSym());
    expect(result!.date).toBe(d1.toISOString().split('T')[0]);
  });
});
