import { describe, it, expect, vi } from 'vitest';
import type { SignalResult } from './signals/types.js';

// Mock all signal detectors before importing scout-score
const mockInsider = vi.fn<(s: string) => Promise<SignalResult>>();
const mockInstitutional = vi.fn<(s: string) => Promise<SignalResult>>();
const mockVolume = vi.fn<(s: string) => Promise<SignalResult>>();
const mockRevenue = vi.fn<(s: string) => Promise<SignalResult>>();
const mockTechnical = vi.fn<(s: string) => Promise<SignalResult>>();

vi.mock('./signals/insider.js', () => ({ detectInsiderSignal: mockInsider }));
vi.mock('./signals/institutional.js', () => ({ detectInstitutionalSignal: mockInstitutional }));
vi.mock('./signals/volume.js', () => ({ detectVolumeSignal: mockVolume }));
vi.mock('./signals/revenue.js', () => ({ detectRevenueSignal: mockRevenue }));
vi.mock('./signals/technical.js', () => ({ detectTechnicalSignal: mockTechnical }));

const { calculateScoutScore } = await import('./scout-score.js');

function makeResult(signal: string, strength: number): SignalResult {
  return {
    signal,
    symbol: 'AAPL',
    strength,
    description: `${signal} signal`,
    detectedAt: '2026-02-10T12:00:00.000Z',
    details: {},
  };
}

function setAllMocks(strengths: { insider: number; institutional: number; volume: number; revenue: number; technical: number }) {
  mockInsider.mockResolvedValue(makeResult('insider', strengths.insider));
  mockInstitutional.mockResolvedValue(makeResult('institutional', strengths.institutional));
  mockVolume.mockResolvedValue(makeResult('volume', strengths.volume));
  mockRevenue.mockResolvedValue(makeResult('revenue', strengths.revenue));
  mockTechnical.mockResolvedValue(makeResult('technical', strengths.technical));
}

describe('calculateScoutScore', () => {
  it('returns correct weighted score with all detectors at 100', async () => {
    setAllMocks({ insider: 100, institutional: 100, volume: 100, revenue: 100, technical: 100 });
    const result = await calculateScoutScore('AAPL');
    expect(result.scoutScore).toBe(100);
    expect(result.signals).toHaveLength(5);
    expect(result.breakdown.insider).toBe(30);
    expect(result.breakdown.institutional).toBe(25);
    expect(result.breakdown.revenue).toBe(20);
    expect(result.breakdown.volume).toBe(15);
    expect(result.breakdown.technical).toBe(10);
  });

  it('returns 0 when all detectors return 0', async () => {
    setAllMocks({ insider: 0, institutional: 0, volume: 0, revenue: 0, technical: 0 });
    const result = await calculateScoutScore('AAPL');
    expect(result.scoutScore).toBe(0);
  });

  it('calculates weighted score correctly with mixed strengths', async () => {
    setAllMocks({ insider: 80, institutional: 60, volume: 40, revenue: 100, technical: 50 });
    const result = await calculateScoutScore('AAPL');
    // 80*0.30 + 60*0.25 + 40*0.15 + 100*0.20 + 50*0.10 = 24+15+6+20+5 = 70
    expect(result.scoutScore).toBe(70);
  });

  it('handles a failed detector gracefully (defaults to 0)', async () => {
    mockInsider.mockRejectedValue(new Error('API timeout'));
    mockInstitutional.mockResolvedValue(makeResult('institutional', 100));
    mockVolume.mockResolvedValue(makeResult('volume', 100));
    mockRevenue.mockResolvedValue(makeResult('revenue', 100));
    mockTechnical.mockResolvedValue(makeResult('technical', 100));

    const result = await calculateScoutScore('AAPL');
    // insider=0: 0*0.30 + 100*0.25 + 100*0.15 + 100*0.20 + 100*0.10 = 0+25+15+20+10 = 70
    expect(result.scoutScore).toBe(70);
    expect(result.signals).toHaveLength(5);
    const insiderSignal = result.signals.find((s) => s.type === 'insider');
    expect(insiderSignal?.strength).toBe(0);
    expect(insiderSignal?.description).toContain('failed');
  });

  it('handles all detectors failing', async () => {
    mockInsider.mockRejectedValue(new Error('fail'));
    mockInstitutional.mockRejectedValue(new Error('fail'));
    mockVolume.mockRejectedValue(new Error('fail'));
    mockRevenue.mockRejectedValue(new Error('fail'));
    mockTechnical.mockRejectedValue(new Error('fail'));

    const result = await calculateScoutScore('AAPL');
    expect(result.scoutScore).toBe(0);
    expect(result.signals).toHaveLength(5);
  });

  it('returns a rounded integer score', async () => {
    // 33*0.30 + 33*0.25 + 33*0.15 + 33*0.20 + 33*0.10 = 9.9+8.25+4.95+6.6+3.3 = 33
    setAllMocks({ insider: 33, institutional: 33, volume: 33, revenue: 33, technical: 33 });
    const result = await calculateScoutScore('AAPL');
    expect(result.scoutScore).toBe(33);
    expect(Number.isInteger(result.scoutScore)).toBe(true);
  });

  it('score is between 0 and 100', async () => {
    setAllMocks({ insider: 50, institutional: 75, volume: 25, revenue: 90, technical: 10 });
    const result = await calculateScoutScore('AAPL');
    expect(result.scoutScore).toBeGreaterThanOrEqual(0);
    expect(result.scoutScore).toBeLessThanOrEqual(100);
  });

  it('breakdown contains all 5 signal types', async () => {
    setAllMocks({ insider: 50, institutional: 50, volume: 50, revenue: 50, technical: 50 });
    const result = await calculateScoutScore('AAPL');
    expect(Object.keys(result.breakdown)).toEqual(
      expect.arrayContaining(['insider', 'institutional', 'volume', 'revenue', 'technical'])
    );
  });
});
