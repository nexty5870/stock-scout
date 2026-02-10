import type { SignalType } from '../types.ts';

const SIGNAL_TYPES: SignalType[] = ['insider', 'institutional', 'volume', 'revenue', 'technical'];

export interface FilterState {
  search: string;
  watchlistOnly: boolean;
  signalTypes: Set<SignalType>;
}

interface FilterBarProps {
  filters: FilterState;
  onSearchChange: (value: string) => void;
  onWatchlistToggle: () => void;
  onSignalTypeToggle: (type: SignalType) => void;
}

export function FilterBar({ filters, onSearchChange, onWatchlistToggle, onSignalTypeToggle }: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-3" data-testid="filter-bar">
      {/* Search */}
      <input
        type="text"
        placeholder="Search symbol or name…"
        value={filters.search}
        onChange={e => onSearchChange(e.target.value)}
        data-testid="search-input"
        className="rounded-md border border-zinc-600 bg-zinc-800 px-3 py-1.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-zinc-400"
      />

      {/* Watchlist toggle */}
      <button
        onClick={onWatchlistToggle}
        data-testid="watchlist-toggle"
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          filters.watchlistOnly
            ? 'bg-amber-600 text-white'
            : 'bg-zinc-700 text-zinc-300 hover:bg-zinc-600'
        }`}
      >
        {filters.watchlistOnly ? '★ Watchlist Only' : 'All Stocks'}
      </button>

      {/* Signal type filters */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-zinc-400">Signals:</span>
        {SIGNAL_TYPES.map(type => (
          <label key={type} className="flex items-center gap-1 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={filters.signalTypes.has(type)}
              onChange={() => onSignalTypeToggle(type)}
              data-testid={`signal-filter-${type}`}
              className="accent-amber-500"
            />
            {type}
          </label>
        ))}
      </div>
    </div>
  );
}
