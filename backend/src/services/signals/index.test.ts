import { describe, it, expect } from 'vitest';
import {
  detectInsiderBuying,
  detectInstitutionalAccumulation,
  detectVolumeAnomaly,
} from './index.js';

describe('signals barrel export', () => {
  it('exports detectInsiderBuying as a function', () => {
    expect(typeof detectInsiderBuying).toBe('function');
  });

  it('exports detectInstitutionalAccumulation as a function', () => {
    expect(typeof detectInstitutionalAccumulation).toBe('function');
  });

  it('exports detectVolumeAnomaly as a function', () => {
    expect(typeof detectVolumeAnomaly).toBe('function');
  });
});
