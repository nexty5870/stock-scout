import { useState, useMemo } from 'react';
import type { ScoutResult } from '../types.ts';
import { WatchlistToggle } from './WatchlistToggle.tsx';

interface StocksTableProps {
  results: ScoutResult[];
  onRowClick: (symbol: string) => void;
  watchlist?: string[];
  onToggleWatchlist?: (symbol: string) => void;
}

type SortKey = 'rank' | 'symbol' | 'name' | 'scoutScore' | 'marketCap' | 'price' | 'change' | 'topSignal';
type SortDir = 'asc' | 'desc';

function formatMarketCap(value: number): string {
  if (value >= 1e12) return `${(value / 1e12).toFixed(1)}T`;
  if (value >= 1e9) return `${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(0)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(0)}K`;
  return value.toString();
}

function formatChange(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

function getScoreColor(score: number): string {
  if (score > 70) return 'var(--color-bullish)';
  if (score >= 40) return 'var(--color-neutral)';
  return 'var(--color-bearish)';
}

function getTopSignal(result: ScoutResult): { type: string; strength: number } | null {
  if (!result.signals.length) return null;
  return result.signals.reduce((best, s) => (s.strength > best.strength ? s : best), result.signals[0]);
}

function getSortValue(result: ScoutResult, key: SortKey, rank: number): string | number {
  switch (key) {
    case 'rank': return rank;
    case 'symbol': return result.stock.symbol;
    case 'name': return result.stock.name;
    case 'scoutScore': return result.scoutScore;
    case 'marketCap': return result.stock.marketCap;
    case 'price': return result.stock.price;
    case 'change': return result.stock.change;
    case 'topSignal': return getTopSignal(result)?.strength ?? -1;
  }
}

const COLUMNS: { key: SortKey; label: string; mono?: boolean }[] = [
  { key: 'rank', label: '#', mono: true },
  { key: 'symbol', label: 'Symbol' },
  { key: 'name', label: 'Name' },
  { key: 'scoutScore', label: 'Score' },
  { key: 'marketCap', label: 'Market Cap', mono: true },
  { key: 'price', label: 'Price', mono: true },
  { key: 'change', label: 'Change', mono: true },
  { key: 'topSignal', label: 'Top Signal' },
];

export function StocksTable({ results, onRowClick, watchlist, onToggleWatchlist }: StocksTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('scoutScore');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sorted = useMemo(() => {
    // First, assign ranks by scoutScore desc
    const ranked = [...results]
      .sort((a, b) => b.scoutScore - a.scoutScore)
      .map((r, i) => ({ result: r, rank: i + 1 }));

    ranked.sort((a, b) => {
      const aVal = getSortValue(a.result, sortKey, a.rank);
      const bVal = getSortValue(b.result, sortKey, b.rank);
      const cmp = typeof aVal === 'string'
        ? aVal.localeCompare(bVal as string)
        : (aVal as number) - (bVal as number);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return ranked;
  }, [results, sortKey, sortDir]);

  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-700">
      <table className="w-full border-collapse bg-zinc-900 text-sm text-zinc-100">
        <thead>
          <tr className="border-b border-zinc-700 bg-zinc-800/50">
            {onToggleWatchlist && (
              <th className="w-10 px-2 py-2 text-center text-xs font-medium uppercase tracking-wider text-zinc-400">★</th>
            )}
            {COLUMNS.map(col => (
              <th
                key={col.key}
                onClick={() => handleSort(col.key)}
                className="cursor-pointer select-none px-3 py-2 text-left text-xs font-medium uppercase tracking-wider text-zinc-400 hover:text-zinc-200"
              >
                {col.label}
                {sortKey === col.key && (
                  <span className="ml-1">{sortDir === 'asc' ? '↑' : '↓'}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map(({ result, rank }) => {
            const topSignal = getTopSignal(result);
            return (
              <tr
                key={result.stock.symbol}
                onClick={() => onRowClick(result.stock.symbol)}
                className="cursor-pointer border-b border-zinc-700/50 transition-colors hover:bg-zinc-800"
              >
                {onToggleWatchlist && (
                  <td className="px-2 py-2 text-center">
                    <WatchlistToggle
                      watched={watchlist?.includes(result.stock.symbol) ?? false}
                      onToggle={() => onToggleWatchlist(result.stock.symbol)}
                    />
                  </td>
                )}
                <td className="px-3 py-2 font-mono">{rank}</td>
                <td className="px-3 py-2 font-semibold text-zinc-50">{result.stock.symbol}</td>
                <td className="px-3 py-2 text-zinc-300">{result.stock.name}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-16 overflow-hidden rounded-full bg-zinc-700">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, result.scoutScore)}%`,
                          backgroundColor: getScoreColor(result.scoutScore),
                        }}
                        data-testid="score-bar"
                      />
                    </div>
                    <span className="font-mono text-xs">{result.scoutScore}</span>
                  </div>
                </td>
                <td className="px-3 py-2 font-mono">{formatMarketCap(result.stock.marketCap)}</td>
                <td className="px-3 py-2 font-mono">${result.stock.price.toFixed(2)}</td>
                <td className={`px-3 py-2 font-mono ${result.stock.change >= 0 ? 'text-[var(--color-bullish)]' : 'text-[var(--color-bearish)]'}`}>
                  {formatChange(result.stock.change)}
                </td>
                <td className="px-3 py-2 text-xs text-zinc-400">
                  {topSignal ? `${topSignal.type} (${topSignal.strength})` : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
