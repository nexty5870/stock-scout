import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../services/api'
import type { StockDetail as StockDetailType, Signal } from '../types'

function formatMarketCap(value: number): string {
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`
  return `$${value.toLocaleString()}`
}

function signalColor(strength: number): string {
  if (strength > 50) return 'bg-green-500'
  if (strength >= 25) return 'bg-amber-500'
  return 'bg-red-500'
}

function signalTextColor(strength: number): string {
  if (strength > 50) return 'text-green-400'
  if (strength >= 25) return 'text-amber-400'
  return 'text-red-400'
}

const signalIcons: Record<string, string> = {
  insider: '👤',
  institutional: '🏛️',
  volume: '📊',
  revenue: '💰',
  technical: '📈',
}

function SignalCard({ signal }: { signal: Signal }) {
  return (
    <div className="rounded-lg border border-gray-700 bg-gray-800 p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">{signalIcons[signal.type] ?? '🔔'}</span>
          <span className={`font-semibold capitalize ${signalTextColor(signal.strength)}`}>
            {signal.type}
          </span>
        </div>
        <span className="text-sm text-gray-400">{signal.date}</span>
      </div>
      <div className="mb-2">
        <div className="mb-1 flex items-center justify-between text-xs text-gray-400">
          <span>Strength</span>
          <span className="font-mono">{signal.strength}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-700">
          <div
            className={`h-full rounded-full ${signalColor(signal.strength)}`}
            style={{ width: `${Math.min(100, Math.max(0, signal.strength))}%` }}
            data-testid="strength-bar"
          />
        </div>
      </div>
      <p className="text-sm text-gray-300">{signal.description}</p>
    </div>
  )
}

export function StockDetail() {
  const { symbol } = useParams<{ symbol: string }>()
  const [data, setData] = useState<StockDetailType | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!symbol) return
    setLoading(true)
    setError(null)
    api
      .getStock(symbol)
      .then(setData)
      .catch((e) => setError(e.message ?? 'Failed to load stock'))
      .finally(() => setLoading(false))
  }, [symbol])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-600 border-t-blue-500" role="status" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="py-10 text-center">
        <p className="mb-4 text-red-400">{error}</p>
        <Link to="/" className="text-blue-400 hover:underline">← Back to Dashboard</Link>
      </div>
    )
  }

  if (!data) return null

  const { stock, signals } = data
  const changePositive = stock.change >= 0

  return (
    <div>
      <Link to="/" className="mb-6 inline-block text-blue-400 hover:underline">
        ← Back to Dashboard
      </Link>

      {/* Company Header */}
      <div className="mb-8 rounded-lg border border-gray-700 bg-gray-800 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-100">{stock.symbol}</h1>
            <p className="text-lg text-gray-400">{stock.name}</p>
            <span className="mt-2 inline-block rounded-full bg-gray-700 px-3 py-1 text-xs text-gray-300">
              {stock.sector}
            </span>
          </div>
          <div className="text-right">
            <p className="font-mono text-3xl font-bold text-gray-100">
              ${stock.price.toFixed(2)}
            </p>
            <p className={`font-mono text-lg ${changePositive ? 'text-green-400' : 'text-red-400'}`}>
              {changePositive ? '+' : ''}{stock.change.toFixed(2)}%
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Market Cap: {formatMarketCap(stock.marketCap)}
            </p>
          </div>
        </div>
      </div>

      {/* Signals */}
      <h2 className="mb-4 text-xl font-semibold text-gray-100">Signals</h2>
      {signals.length === 0 ? (
        <p className="text-gray-400">No signals detected.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {signals.map((signal, i) => (
            <SignalCard key={`${signal.type}-${i}`} signal={signal} />
          ))}
        </div>
      )}
    </div>
  )
}
