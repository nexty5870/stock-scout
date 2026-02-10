import { useParams } from 'react-router-dom'

export function StockDetail() {
  const { symbol } = useParams<{ symbol: string }>()
  return <p className="text-zinc-400">Stock Detail: {symbol}</p>
}
