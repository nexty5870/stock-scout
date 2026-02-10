import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders Stock Scout header', () => {
    render(<App />)
    expect(screen.getByText('Stock Scout')).toBeInTheDocument()
  })

  it('renders with dark background', () => {
    render(<App />)
    const container = screen.getByText('Stock Scout').closest('div.min-h-screen')
    expect(container).toHaveClass('bg-zinc-950')
  })

  it('renders dashboard placeholder', () => {
    render(<App />)
    expect(screen.getByText('Dashboard loading...')).toBeInTheDocument()
  })
})
