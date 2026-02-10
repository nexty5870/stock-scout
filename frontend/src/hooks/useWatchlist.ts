import { useState, useCallback } from 'react';

const STORAGE_KEY = 'stock-scout-watchlist';

function readStorage(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStorage(symbols: string[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols));
}

export function useWatchlist() {
  const [watchlist, setWatchlist] = useState<string[]>(readStorage);

  const add = useCallback((symbol: string) => {
    setWatchlist(prev => {
      if (prev.includes(symbol)) return prev;
      const next = [...prev, symbol];
      writeStorage(next);
      return next;
    });
  }, []);

  const remove = useCallback((symbol: string) => {
    setWatchlist(prev => {
      const next = prev.filter(s => s !== symbol);
      writeStorage(next);
      return next;
    });
  }, []);

  const toggle = useCallback((symbol: string) => {
    setWatchlist(prev => {
      const next = prev.includes(symbol)
        ? prev.filter(s => s !== symbol)
        : [...prev, symbol];
      writeStorage(next);
      return next;
    });
  }, []);

  const isWatched = useCallback((symbol: string) => watchlist.includes(symbol), [watchlist]);

  return { watchlist, add, remove, toggle, isWatched };
}
