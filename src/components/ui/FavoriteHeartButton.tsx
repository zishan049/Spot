import React from 'react';
import { Heart } from 'lucide-react';
import { useLibraryStore } from '../../stores/useLibraryStore';

export interface FavoriteHeartButtonProps {
  trackId: string;
  title: string;
  isFavorite: boolean;
  onToggle?: (trackId: string) => void;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_ICON_CLASS: Record<NonNullable<FavoriteHeartButtonProps['size']>, string> = {
  xs: 'w-3 h-3',
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
};

const SIZE_PAD_CLASS: Record<NonNullable<FavoriteHeartButtonProps['size']>, string> = {
  xs: 'p-1',
  sm: 'p-1.5',
  md: 'p-1.5',
};

/**
 * Reusable quick-favorite Heart toggle button for track rows, cards, queue items, and search results.
 */
export const FavoriteHeartButton: React.FC<FavoriteHeartButtonProps> = ({
  trackId,
  title,
  isFavorite,
  onToggle,
  size = 'sm',
  className = '',
}) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (onToggle) {
      onToggle(trackId);
    } else {
      void useLibraryStore.getState().toggleFavorite(trackId);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onPointerDown={(e) => e.stopPropagation()}
      aria-label={isFavorite ? `Remove ${title} from Favorites` : `Favorite ${title}`}
      aria-pressed={isFavorite}
      title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
      className={`${SIZE_PAD_CLASS[size]} rounded-full cursor-pointer transition-all active:scale-90 shrink-0 ${
        isFavorite
          ? 'text-[var(--accent)] hover:bg-[var(--accent-soft)]'
          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
      } ${className}`}
    >
      <Heart className={`${SIZE_ICON_CLASS[size]} ${isFavorite ? 'fill-current' : ''}`} />
    </button>
  );
};
