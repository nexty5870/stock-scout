import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Dashboard } from './Dashboard.tsx';
import { api } from '../services/api.ts';
import type { ScanResponse } from '../types.ts';

vi.mock('../services/api.ts', () => ({
  api: {
    scan: vi.fn(),
  },
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

const mockResponse: ScanResponse = {
  results: [
    {
      stock: { symbol: 'AAPL', name: 'Apple Inc', sector: 'Tech', marketCap: 3e12, price: 190.5, change: 1.25, volume: 50000000 },
      signals: [{ type: 'insider', strength: 80, description: 'CEO bought shares', date: '2026-01-15' }],
      scoutScore: 85,
      breakdown: { insider: 80, institutional: 0, volume: 0, revenue: 0, technical: 5 },
    },
    {
      stock: { symbol: 'MSFT', name: 'Microsoft', sector: 'Tech', marketCap: 2.8e12, price: 415.0, change: -0.5, volume: 30000000 },
      signals: [{ type: 'volume', strength: 60, description: 'Volume spike', date: '2026-01-14' }],
      scoutScore: 45,
      breakdown: { insider: 0, institutional: 20, volume: 10, revenue: 10, technical: 5 },
    },
  ],
  lastScanned: '2026-02-10T16:00:00Z',
  universeSize: 2,
};

function renderDashboard() {
  return render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Dashboard', () => {
  it('shows loading state initially', () => {
    vi.mocked(api.scan).mockReturnValue(new Promise(() => {})); // never resolves
    renderDashboard();
    expect(screen.getByTestId('loading')).toBeInTheDocument();
  });

  it('renders data after scan completes', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument();
    });
    expect(screen.getByText('MSFT')).toBeInTheDocument();
    expect(screen.getByTestId('last-scanned')).toBeInTheDocument();
  });

  it('shows stats bar with correct values', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId('stats-bar')).toBeInTheDocument();
    });
    const statsBar = screen.getByTestId('stats-bar');
    expect(statsBar).toHaveTextContent('Universe: 2');
    expect(statsBar).toHaveTextContent('Avg Score: 65');
    expect(statsBar).toHaveTextContent('With Signals: 2');
  });

  it('shows error state with retry button', async () => {
    vi.mocked(api.scan).mockRejectedValue(new Error('Network error'));
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId('error')).toBeInTheDocument();
    });
    expect(screen.getByText('Network error')).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
  });

  it('retry button calls scan again', async () => {
    vi.mocked(api.scan).mockRejectedValueOnce(new Error('fail'));
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('Retry')).toBeInTheDocument();
    });
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    fireEvent.click(screen.getByText('Retry'));
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument();
    });
    expect(api.scan).toHaveBeenCalledTimes(2);
  });

  it('refresh button triggers new scan', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId('refresh-btn')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('refresh-btn'));
    expect(api.scan).toHaveBeenCalledTimes(2);
  });

  it('navigates to stock detail on row click', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('AAPL').closest('tr')!);
    expect(mockNavigate).toHaveBeenCalledWith('/stock/AAPL');
  });

  it('renders filter bar', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByTestId('filter-bar')).toBeInTheDocument();
    });
  });

  it('search filters stocks by symbol', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'micro' } });
    expect(screen.queryByText('AAPL')).not.toBeInTheDocument();
    expect(screen.getByText('MSFT')).toBeInTheDocument();
  });

  it('clearing search shows all stocks', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'AAPL' } });
    expect(screen.queryByText('MSFT')).not.toBeInTheDocument();
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: '' } });
    expect(screen.getByText('AAPL')).toBeInTheDocument();
    expect(screen.getByText('MSFT')).toBeInTheDocument();
  });

  it('signal type filter shows only matching stocks', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTestId('signal-filter-insider'));
    expect(screen.getByText('AAPL')).toBeInTheDocument();
    expect(screen.queryByText('MSFT')).not.toBeInTheDocument();
  });

  it('combined filters use AND logic', async () => {
    vi.mocked(api.scan).mockResolvedValue(mockResponse);
    renderDashboard();
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument();
    });
    // Filter by insider signal — only AAPL has insider
    fireEvent.click(screen.getByTestId('signal-filter-insider'));
    expect(screen.getByText('AAPL')).toBeInTheDocument();
    // Now also search for "micro" — should match nothing (AAPL doesn't match, MSFT filtered by signal)
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'micro' } });
    expect(screen.queryByText('AAPL')).not.toBeInTheDocument();
    expect(screen.queryByText('MSFT')).not.toBeInTheDocument();
  });
});
