import { Star } from "lucide-react";

export function Stars({ rating, size = 15 }: { rating: number; size?: number }) {
  const rounded = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          className={i <= rounded ? "fill-gold-400 text-gold-400" : "fill-transparent text-line"}
        />
      ))}
    </span>
  );
}
