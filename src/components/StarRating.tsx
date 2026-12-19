import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  reviewCount?: number;
  reviewsLabel?: string;
  size?: 'sm' | 'md';
}

export function StarRating({
  rating,
  reviewCount,
  reviewsLabel = 'avis',
  size = 'sm',
}: StarRatingProps) {
  const fullStars = Math.floor(rating);
  const hasHalf = rating - fullStars >= 0.4;
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';

  return (
    <div className="inline-flex items-center gap-1.5 text-slate-700">
      <div className="inline-flex items-center gap-0.5" aria-label={`${rating.toFixed(1)} / 5`}>
        {[0, 1, 2, 3, 4].map((idx) => {
          const filled = idx < fullStars || (idx === fullStars && hasHalf);
          return (
            <Star
              key={idx}
              className={`${iconClass} ${
                filled
                  ? 'fill-[#D97706] text-[#D97706]'
                  : 'fill-slate-200 text-slate-200'
              }`}
              strokeWidth={1.5}
            />
          );
        })}
      </div>
      <span className="text-xs font-semibold text-slate-900 tabular-nums">
        {rating.toFixed(1)}
      </span>
      {typeof reviewCount === 'number' && (
        <>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            {reviewCount} {reviewsLabel}
          </span>
        </>
      )}
    </div>
  );
}
