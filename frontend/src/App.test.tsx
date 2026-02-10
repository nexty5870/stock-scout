import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect } from 'vitest'
import App from './App'

describe('App', () => {
  it('renders Stock Scout header', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    expect(screen.getByText('Stock Scout')).toBeInTheDocument()
  })

  it('renders with dark background', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    const container = screen.getByText('Stock Scout').closest('div.min-h-screen')
    expect(container).toHaveClass('bg-zinc-950')
  })

  it('renders Dashboard at /', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    // Dashboard now shows loading state on mount (calls api.scan)
    expect(screen.getByTestId('loading')).toBeInTheDocument()
  })

  it('renders Stock Detail at /stock/:symbol', () => {
    render(
      <MemoryRouter initialEntries={['/stock/AAPL']}>
        <App />
      </MemoryRouter>,
    )
    expect(screen.getByText('Stock Detail: AAPL')).toBeInTheDocument()
  })
})
