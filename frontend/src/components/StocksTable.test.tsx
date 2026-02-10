import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StocksTable } from './StocksTable';
import type { ScoutResult } from '../types';

const mockResults: ScoutResult[] = [
  {
    stock: { symbol: 'AAPL', name: 'Apple Inc', sector: 'Technology', marketCap: 3.2e12, price: 195.5, change: 2.35, volume: 50000000 },
    signals: [
      { type: 'insider', strength: 80, description: 'Insider buying', date: '2026-01-15' },
      { type: 'volume', strength: 60, description: 'Volume spike', date: '2026-01-14' },
    ],
    scoutScore: 85,
    breakdown: { insider: 80, institutional: 0, volume: 60, revenue: 0, technical: 0 },
  },
  {
    stock: { symbol: 'MSFT', name: 'Microsoft Corp', sector: 'Technology', marketCap: 2.8e12, price: 420.1, change: -1.2, volume: 30000000 },
    signals: [
      { type: 'institutional', strength: 45, description: 'Fund accumulation', date: '2026-01-13' },
    ],
    scoutScore: 55,
    breakdown: { insider: 0, institutional: 45, volume: 0, revenue: 0, technical: 0 },
  },
  {
    stock: { symbol: 'PENNY', name: 'Penny Stock', sector: 'Other', marketCap: 5e6, price: 0.5, change: -5.0, volume: 1000 },
    signals: [],
    scoutScore: 20,
    breakdown: { insider: 0, institutional: 0, volume: 0, revenue: 0, technical: 0 },
  },
];

describe('StocksTable', () => {
  it('renders all columns and rows', () => {
    render(<StocksTable results={mockResults} onRowClick={() => {}} />);
    expect(screen.getByText('AAPL')).toBeInTheDocument();
    expect(screen.getByText('MSFT')).toBeInTheDocument();
    expect(screen.getByText('PENNY')).toBeInTheDocument();
    expect(screen.getByText('Apple Inc')).toBeInTheDocument();
    // Column headers
    expect(screen.getByText('Symbol')).toBeInTheDocument();
    expect(screen.getByText('Score')).toBeInTheDocument();
    expect(screen.getByText('Market Cap')).toBeInTheDocument();
  });

  it('formats market cap as abbreviated value', () => {
    render(<StocksTable results={mockResults} onRowClick={() => {}} />);
    expect(screen.getByText('3.2T')).toBeInTheDocument();
    expect(screen.getByText('2.8T')).toBeInTheDocument();
    expect(screen.getByText('5M')).toBeInTheDocument();
  });

  it('formats change with +/- sign', () => {
    render(<StocksTable results={mockResults} onRowClick={() => {}} />);
    expect(screen.getByText('+2.35%')).toBeInTheDocument();
    expect(screen.getByText('-1.20%')).toBeInTheDocument();
  });

  it('applies correct score bar colors', () => {
    render(<StocksTable results={mockResults} onRowClick={() => {}} />);
    const bars = screen.getAllByTestId('score-bar');
    // AAPL (85) = green, sorted first by default (desc scoutScore)
    expect(bars[0].style.backgroundColor).toBe('var(--color-bullish)');
    // MSFT (55) = amber
    expect(bars[1].style.backgroundColor).toBe('var(--color-neutral)');
    // PENNY (20) = red
    expect(bars[2].style.backgroundColor).toBe('var(--color-bearish)');
  });

  it('uses monospace font for number columns', () => {
    render(<StocksTable results={mockResults} onRowClick={() => {}} />);
    // Price cells have font-mono class
    const priceCell = screen.getByText('$195.50');
    expect(priceCell.className).toContain('font-mono');
  });

  it('calls onRowClick with symbol when row is clicked', () => {
    const onClick = vi.fn();
    render(<StocksTable results={mockResults} onRowClick={onClick} />);
    fireEvent.click(screen.getByText('AAPL'));
    expect(onClick).toHaveBeenCalledWith('AAPL');
  });

  it('sorts by column when header is clicked', () => {
    render(<StocksTable results={mockResults} onRowClick={() => {}} />);
    // Default: sorted by scoutScore desc → AAPL, MSFT, PENNY
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('AAPL');
    expect(rows[2]).toHaveTextContent('MSFT');
    expect(rows[3]).toHaveTextContent('PENNY');

    // Click Symbol header to sort by symbol desc
    fireEvent.click(screen.getByText('Symbol'));
    const rows2 = screen.getAllByRole('row');
    // desc: PENNY, MSFT, AAPL
    expect(rows2[1]).toHaveTextContent('PENNY');
    expect(rows2[2]).toHaveTextContent('MSFT');
    expect(rows2[3]).toHaveTextContent('AAPL');

    // Click again to toggle asc
    fireEvent.click(screen.getByText('Symbol'));
    const rows3 = screen.getAllByRole('row');
    expect(rows3[1]).toHaveTextContent('AAPL');
    expect(rows3[2]).toHaveTextContent('MSFT');
    expect(rows3[3]).toHaveTextContent('PENNY');
  });

  it('shows top signal type and strength', () => {
    render(<StocksTable results={mockResults} onRowClick={() => {}} />);
    // AAPL top signal: insider (80)
    expect(screen.getByText('insider (80)')).toBeInTheDocument();
    expect(screen.getByText('institutional (45)')).toBeInTheDocument();
    // PENNY has no signals, shows dash
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
