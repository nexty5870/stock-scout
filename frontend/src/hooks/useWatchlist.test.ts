import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWatchlist } from './useWatchlist';

describe('useWatchlist', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts with empty watchlist', () => {
    const { result } = renderHook(() => useWatchlist());
    expect(result.current.watchlist).toEqual([]);
  });

  it('adds a symbol', () => {
    const { result } = renderHook(() => useWatchlist());
    act(() => result.current.add('AAPL'));
    expect(result.current.watchlist).toEqual(['AAPL']);
    expect(result.current.isWatched('AAPL')).toBe(true);
  });

  it('does not duplicate on add', () => {
    const { result } = renderHook(() => useWatchlist());
    act(() => result.current.add('AAPL'));
    act(() => result.current.add('AAPL'));
    expect(result.current.watchlist).toEqual(['AAPL']);
  });

  it('removes a symbol', () => {
    const { result } = renderHook(() => useWatchlist());
    act(() => result.current.add('AAPL'));
    act(() => result.current.remove('AAPL'));
    expect(result.current.watchlist).toEqual([]);
    expect(result.current.isWatched('AAPL')).toBe(false);
  });

  it('toggles a symbol', () => {
    const { result } = renderHook(() => useWatchlist());
    act(() => result.current.toggle('MSFT'));
    expect(result.current.isWatched('MSFT')).toBe(true);
    act(() => result.current.toggle('MSFT'));
    expect(result.current.isWatched('MSFT')).toBe(false);
  });

  it('persists to localStorage', () => {
    const { result } = renderHook(() => useWatchlist());
    act(() => result.current.add('GOOG'));
    expect(JSON.parse(localStorage.getItem('stock-scout-watchlist')!)).toEqual(['GOOG']);
  });

  it('reads from localStorage on init', () => {
    localStorage.setItem('stock-scout-watchlist', JSON.stringify(['TSLA', 'NVDA']));
    const { result } = renderHook(() => useWatchlist());
    expect(result.current.watchlist).toEqual(['TSLA', 'NVDA']);
  });

  it('handles corrupt localStorage gracefully', () => {
    localStorage.setItem('stock-scout-watchlist', 'not-json');
    const { result } = renderHook(() => useWatchlist());
    expect(result.current.watchlist).toEqual([]);
  });
});
