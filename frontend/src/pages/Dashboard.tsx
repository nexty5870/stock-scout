import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.ts';
import { StocksTable } from '../components/StocksTable.tsx';
import { FilterBar, type FilterState } from '../components/FilterBar.tsx';
import { useWatchlist } from '../hooks/useWatchlist.ts';
import type { ScoutResult, SignalType } from '../types.ts';

export function Dashboard() {
  const navigate = useNavigate();
  const [results, setResults] = useState<ScoutResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const { watchlist, toggle: toggleWatchlist, isWatched } = useWatchlist();

  const [filters, setFilters] = useState<FilterState>({
    search: '',
    watchlistOnly: false,
    signalTypes: new Set<SignalType>(),
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.scan();
      setResults(data.results);
      setLastScanned(data.lastScanned);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredResults = useMemo(() => {
    let filtered = results;

    // Text search
    if (filters.search) {
      const q = filters.search.toLowerCase();
      filtered = filtered.filter(r =>
        r.stock.symbol.toLowerCase().includes(q) ||
        r.stock.name.toLowerCase().includes(q)
      );
    }

    // Watchlist only
    if (filters.watchlistOnly) {
      filtered = filtered.filter(r => isWatched(r.stock.symbol));
    }

    // Signal type filter (only when at least one is checked)
    if (filters.signalTypes.size > 0) {
      filtered = filtered.filter(r =>
        r.signals.some(s => filters.signalTypes.has(s.type))
      );
    }

    return filtered;
  }, [results, filters, isWatched]);

  const stats = useMemo(() => {
    const universeSize = filteredResults.length;
    const avgScore = universeSize > 0
      ? Math.round(filteredResults.reduce((sum, r) => sum + r.scoutScore, 0) / universeSize)
      : 0;
    const withSignals = filteredResults.filter(r => r.signals.length > 0).length;
    return { universeSize, avgScore, withSignals };
  }, [filteredResults]);

  const handleRowClick = (symbol: string) => {
    navigate(`/stock/${symbol}`);
  };

  const handleSearchChange = useCallback((value: string) => {
    setFilters(prev => ({ ...prev, search: value }));
  }, []);

  const handleWatchlistToggle = useCallback(() => {
    setFilters(prev => ({ ...prev, watchlistOnly: !prev.watchlistOnly }));
  }, []);

  const handleSignalTypeToggle = useCallback((type: SignalType) => {
    setFilters(prev => {
      const next = new Set(prev.signalTypes);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return { ...prev, signalTypes: next };
    });
  }, []);

  if (loading && results.length === 0) {
    return (
      <div className="flex items-center justify-center py-20" data-testid="loading">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-600 border-t-zinc-200" />
        <span className="ml-3 text-zinc-400">Scanning stocks…</span>
      </div>
    );
  }

  if (error && results.length === 0) {
    return (
      <div className="py-20 text-center" data-testid="error">
        <p className="text-[var(--color-bearish)]">{error}</p>
        <button
          onClick={loadData}
          className="mt-4 rounded-md bg-zinc-700 px-4 py-2 text-sm text-zinc-200 hover:bg-zinc-600"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Subtitle bar */}
      <div className="flex items-center justify-between">
        <div className="text-sm text-zinc-400">
          {lastScanned && (
            <span data-testid="last-scanned">
              Last scanned: {new Date(lastScanned).toLocaleString()}
            </span>
          )}
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          data-testid="refresh-btn"
          className="flex items-center gap-2 rounded-md bg-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-600 disabled:opacity-50"
        >
          {loading && (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-500 border-t-zinc-200" data-testid="refresh-spinner" />
          )}
          Refresh
        </button>
      </div>

      {/* Filter bar */}
      <FilterBar
        filters={filters}
        onSearchChange={handleSearchChange}
        onWatchlistToggle={handleWatchlistToggle}
        onSignalTypeToggle={handleSignalTypeToggle}
      />

      {/* Stats bar */}
      <div className="flex gap-6 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm" data-testid="stats-bar">
        <div>
          <span className="text-zinc-400">Universe: </span>
          <span className="font-mono text-zinc-100">{stats.universeSize}</span>
        </div>
        <div>
          <span className="text-zinc-400">Avg Score: </span>
          <span className="font-mono text-zinc-100">{stats.avgScore}</span>
        </div>
        <div>
          <span className="text-zinc-400">With Signals: </span>
          <span className="font-mono text-zinc-100">{stats.withSignals}</span>
        </div>
      </div>

      {/* Table */}
      <StocksTable
        results={filteredResults}
        onRowClick={handleRowClick}
        watchlist={watchlist}
        onToggleWatchlist={toggleWatchlist}
      />
    </div>
  );
}
