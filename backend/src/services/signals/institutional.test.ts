import { describe, it, expect, vi, afterEach } from 'vitest';
import { detectInstitutionalAccumulation } from './institutional.js';
import type { InstitutionalHolder } from './types.js';

// Use unique symbols per test to avoid FMPClient cache collisions
let symbolCounter = 0;
function uniqueSymbol(): string {
  return `TEST${++symbolCounter}`;
}

function mockFetch(data: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    statusText: 'OK',
    json: () => Promise.resolve(data),
  });
}

function makeHolder(overrides: Partial<InstitutionalHolder> = {}): InstitutionalHolder {
  return {
    holder: 'Vanguard Group',
    shares: 1000000,
    dateReported: '2026-01-15',
    change: 0,
    weightPercent: 5.0,
    ...overrides,
  };
}

describe('detectInstitutionalAccumulation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns null when no holders data', async () => {
    globalThis.fetch = mockFetch([]);
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).toBeNull();
  });

  it('returns null when API returns empty', async () => {
    globalThis.fetch = mockFetch(null);
    // FMPClient will likely return null/empty
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).toBeNull();
  });

  it('detects new institutional position (single quarter only)', async () => {
    globalThis.fetch = mockFetch([
      makeHolder({ holder: 'BlackRock', shares: 500000, dateReported: '2026-01-15' }),
    ]);
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).not.toBeNull();
    expect(result!.type).toBe('institutional');
    // base 20 + new position 30 = 50
    expect(result!.strength).toBe(50);
    expect(result!.description).toContain('new institutional position');
  });

  it('returns null when holdings are stable quarter over quarter', async () => {
    globalThis.fetch = mockFetch([
      makeHolder({ holder: 'Vanguard', shares: 1000000, dateReported: '2026-01-15' }),
      makeHolder({ holder: 'Vanguard', shares: 1000000, dateReported: '2025-10-15' }),
    ]);
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).toBeNull();
  });

  it('detects >10% increase in existing holdings', async () => {
    globalThis.fetch = mockFetch([
      makeHolder({ holder: 'Vanguard', shares: 1200000, dateReported: '2026-01-15' }),
      makeHolder({ holder: 'Vanguard', shares: 1000000, dateReported: '2025-10-15' }),
    ]);
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).not.toBeNull();
    // base 20 + increased 25 = 45
    expect(result!.strength).toBe(45);
    expect(result!.description).toContain('increased >10%');
  });

  it('does not flag small increases (<= 10%)', async () => {
    globalThis.fetch = mockFetch([
      makeHolder({ holder: 'Vanguard', shares: 1050000, dateReported: '2026-01-15' }),
      makeHolder({ holder: 'Vanguard', shares: 1000000, dateReported: '2025-10-15' }),
    ]);
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).toBeNull();
  });

  it('detects multiple institutions accumulating (3+) with bonus', async () => {
    globalThis.fetch = mockFetch([
      // 3 new positions (single quarter each)
      makeHolder({ holder: 'BlackRock', shares: 500000, dateReported: '2026-01-15' }),
      makeHolder({ holder: 'Fidelity', shares: 300000, dateReported: '2026-01-10' }),
      makeHolder({ holder: 'State Street', shares: 200000, dateReported: '2026-01-05' }),
    ]);
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).not.toBeNull();
    // base 20 + new 30 + multiple 25 = 75
    expect(result!.strength).toBe(75);
    expect(result!.description).toContain('3 institutions accumulating');
  });

  it('caps strength at 100', async () => {
    globalThis.fetch = mockFetch([
      // 3 new positions + 1 with >10% increase = all bonuses
      makeHolder({ holder: 'BlackRock', shares: 500000, dateReported: '2026-01-15' }),
      makeHolder({ holder: 'Fidelity', shares: 300000, dateReported: '2026-01-10' }),
      makeHolder({ holder: 'State Street', shares: 200000, dateReported: '2026-01-05' }),
      makeHolder({ holder: 'Vanguard', shares: 1500000, dateReported: '2026-01-15' }),
      makeHolder({ holder: 'Vanguard', shares: 1000000, dateReported: '2025-10-15' }),
    ]);
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).not.toBeNull();
    // base 20 + new 30 + increased 25 + multiple 25 = 100
    expect(result!.strength).toBe(100);
  });

  it('detects holder going from 0 to positive shares as new position', async () => {
    globalThis.fetch = mockFetch([
      makeHolder({ holder: 'Vanguard', shares: 500000, dateReported: '2026-01-15' }),
      makeHolder({ holder: 'Vanguard', shares: 0, dateReported: '2025-10-15' }),
    ]);
    const result = await detectInstitutionalAccumulation(uniqueSymbol());
    expect(result).not.toBeNull();
    // base 20 + new 30 = 50
    expect(result!.strength).toBe(50);
    expect(result!.description).toContain('new institutional position');
  });
});
