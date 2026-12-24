import { Heart } from 'lucide-react';
import { cn } from '../lib/cn';
import { useAppStore } from '../store/useAppStore';

interface FavoriteButtonProps {
  questionId: string;
  className?: string;
}

export function FavoriteButton({ questionId, className }: FavoriteButtonProps) {
  const favorited = useAppStore((state) => state.favorites.includes(questionId));
  const toggleFavorite = useAppStore((state) => state.toggleFavorite);

  return (
    <button
      type="button"
      aria-pressed={favorited}
      title={favorited ? '点击取消收藏' : '点击收藏'}
      onClick={() => toggleFavorite(questionId)}
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-1 rounded-btn border px-3 text-xs font-medium transition-colors',
        favorited
          ? 'border-primary bg-primary-soft text-primary'
          : 'border-line bg-surface text-ink-secondary hover:border-primary hover:text-primary',
        className,
      )}
    >
      <Heart size={14} className={cn(favorited && 'fill-current')} />
      {favorited ? '已收藏' : '收藏'}
    </button>
  );
}
