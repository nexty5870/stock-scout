interface WatchlistToggleProps {
  watched: boolean;
  onToggle: () => void;
}

export function WatchlistToggle({ watched, onToggle }: WatchlistToggleProps) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className="p-1 text-lg transition-colors hover:scale-110"
      aria-label={watched ? 'Remove from watchlist' : 'Add to watchlist'}
      data-testid="watchlist-toggle"
    >
      {watched ? '★' : '☆'}
    </button>
  );
}
