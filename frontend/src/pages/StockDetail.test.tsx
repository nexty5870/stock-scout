import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Routes, Route } from 'react-router-dom'
import { StockDetail } from './StockDetail'
import type { StockDetail as StockDetailType } from '../types'

vi.mock('../services/api', () => ({
  api: {
    getStock: vi.fn(),
  },
}))

import { api } from '../services/api'

const mockData: StockDetailType = {
  stock: {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    sector: 'Technology',
    marketCap: 3e12,
    price: 195.5,
    change: 2.35,
    volume: 50000000,
  },
  signals: [
    { type: 'insider', strength: 75, description: 'CEO bought shares', date: '2026-02-01' },
    { type: 'volume', strength: 30, description: 'Above average volume', date: '2026-02-05' },
    { type: 'technical', strength: 15, description: 'Below moving average', date: '2026-02-08' },
  ],
  financials: [],
  priceHistory: [],
}

function renderDetail(symbol = 'AAPL') {
  return render(
    <MemoryRouter initialEntries={[`/stock/${symbol}`]}>
      <Routes>
        <Route path="/stock/:symbol" element={<StockDetail />} />
        <Route path="/" element={<p>Dashboard</p>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('StockDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading state initially', () => {
    vi.mocked(api.getStock).mockReturnValue(new Promise(() => {}))
    renderDetail()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('renders stock details after loading', async () => {
    vi.mocked(api.getStock).mockResolvedValue(mockData)
    renderDetail()
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument()
    })
    expect(screen.getByText('Apple Inc.')).toBeInTheDocument()
    expect(screen.getByText('Technology')).toBeInTheDocument()
    expect(screen.getByText('$195.50')).toBeInTheDocument()
    expect(screen.getByText('+2.35%')).toBeInTheDocument()
    expect(screen.getByText('Market Cap: $3.00T')).toBeInTheDocument()
  })

  it('renders signals with correct colors', async () => {
    vi.mocked(api.getStock).mockResolvedValue(mockData)
    renderDetail()
    await waitFor(() => {
      expect(screen.getByText('CEO bought shares')).toBeInTheDocument()
    })
    expect(screen.getByText('Above average volume')).toBeInTheDocument()
    expect(screen.getByText('Below moving average')).toBeInTheDocument()

    const bars = screen.getAllByTestId('strength-bar')
    expect(bars[0].className).toContain('bg-green-500')
    expect(bars[1].className).toContain('bg-amber-500')
    expect(bars[2].className).toContain('bg-red-500')
  })

  it('shows error state on fetch failure', async () => {
    vi.mocked(api.getStock).mockRejectedValue(new Error('Network error'))
    renderDetail()
    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument()
    })
  })

  it('colors negative change red', async () => {
    const negativeData = {
      ...mockData,
      stock: { ...mockData.stock, change: -1.5 },
    }
    vi.mocked(api.getStock).mockResolvedValue(negativeData)
    renderDetail()
    await waitFor(() => {
      expect(screen.getByText('-1.50%')).toBeInTheDocument()
    })
    expect(screen.getByText('-1.50%').className).toContain('text-red-400')
  })

  it('has back button linking to dashboard', async () => {
    vi.mocked(api.getStock).mockResolvedValue(mockData)
    renderDetail()
    await waitFor(() => {
      expect(screen.getByText('AAPL')).toBeInTheDocument()
    })
    const backLink = screen.getByText('← Back to Dashboard')
    expect(backLink).toHaveAttribute('href', '/')
  })
})
