import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WatchlistToggle } from './WatchlistToggle';

describe('WatchlistToggle', () => {
  it('renders filled star when watched', () => {
    render(<WatchlistToggle watched={true} onToggle={() => {}} />);
    expect(screen.getByTestId('watchlist-toggle').textContent).toBe('★');
  });

  it('renders outline star when not watched', () => {
    render(<WatchlistToggle watched={false} onToggle={() => {}} />);
    expect(screen.getByTestId('watchlist-toggle').textContent).toBe('☆');
  });

  it('calls onToggle when clicked', () => {
    const onToggle = vi.fn();
    render(<WatchlistToggle watched={false} onToggle={onToggle} />);
    fireEvent.click(screen.getByTestId('watchlist-toggle'));
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('has correct aria-label when watched', () => {
    render(<WatchlistToggle watched={true} onToggle={() => {}} />);
    expect(screen.getByLabelText('Remove from watchlist')).toBeDefined();
  });

  it('has correct aria-label when not watched', () => {
    render(<WatchlistToggle watched={false} onToggle={() => {}} />);
    expect(screen.getByLabelText('Add to watchlist')).toBeDefined();
  });
});
