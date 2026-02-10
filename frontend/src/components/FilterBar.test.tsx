import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FilterBar, type FilterState } from './FilterBar';
import type { SignalType } from '../types';

const defaultFilters: FilterState = {
  search: '',
  watchlistOnly: false,
  signalTypes: new Set<SignalType>(),
};

describe('FilterBar', () => {
  it('renders search input, watchlist toggle, and signal type checkboxes', () => {
    render(
      <FilterBar
        filters={defaultFilters}
        onSearchChange={vi.fn()}
        onWatchlistToggle={vi.fn()}
        onSignalTypeToggle={vi.fn()}
      />
    );
    expect(screen.getByTestId('search-input')).toBeInTheDocument();
    expect(screen.getByTestId('watchlist-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('signal-filter-insider')).toBeInTheDocument();
    expect(screen.getByTestId('signal-filter-institutional')).toBeInTheDocument();
    expect(screen.getByTestId('signal-filter-volume')).toBeInTheDocument();
    expect(screen.getByTestId('signal-filter-revenue')).toBeInTheDocument();
    expect(screen.getByTestId('signal-filter-technical')).toBeInTheDocument();
  });

  it('fires onSearchChange when typing', () => {
    const onSearchChange = vi.fn();
    render(
      <FilterBar
        filters={defaultFilters}
        onSearchChange={onSearchChange}
        onWatchlistToggle={vi.fn()}
        onSignalTypeToggle={vi.fn()}
      />
    );
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'AAPL' } });
    expect(onSearchChange).toHaveBeenCalledWith('AAPL');
  });

  it('fires onWatchlistToggle when clicked', () => {
    const onWatchlistToggle = vi.fn();
    render(
      <FilterBar
        filters={defaultFilters}
        onSearchChange={vi.fn()}
        onWatchlistToggle={onWatchlistToggle}
        onSignalTypeToggle={vi.fn()}
      />
    );
    fireEvent.click(screen.getByTestId('watchlist-toggle'));
    expect(onWatchlistToggle).toHaveBeenCalledTimes(1);
  });

  it('fires onSignalTypeToggle when checkbox clicked', () => {
    const onSignalTypeToggle = vi.fn();
    render(
      <FilterBar
        filters={defaultFilters}
        onSearchChange={vi.fn()}
        onWatchlistToggle={vi.fn()}
        onSignalTypeToggle={onSignalTypeToggle}
      />
    );
    fireEvent.click(screen.getByTestId('signal-filter-insider'));
    expect(onSignalTypeToggle).toHaveBeenCalledWith('insider');
  });

  it('shows watchlist toggle as active when watchlistOnly is true', () => {
    render(
      <FilterBar
        filters={{ ...defaultFilters, watchlistOnly: true }}
        onSearchChange={vi.fn()}
        onWatchlistToggle={vi.fn()}
        onSignalTypeToggle={vi.fn()}
      />
    );
    expect(screen.getByTestId('watchlist-toggle')).toHaveTextContent('Watchlist Only');
  });

  it('shows signal checkboxes as checked when in signalTypes set', () => {
    render(
      <FilterBar
        filters={{ ...defaultFilters, signalTypes: new Set(['volume', 'revenue'] as SignalType[]) }}
        onSearchChange={vi.fn()}
        onWatchlistToggle={vi.fn()}
        onSignalTypeToggle={vi.fn()}
      />
    );
    expect(screen.getByTestId('signal-filter-volume')).toBeChecked();
    expect(screen.getByTestId('signal-filter-revenue')).toBeChecked();
    expect(screen.getByTestId('signal-filter-insider')).not.toBeChecked();
  });
});
