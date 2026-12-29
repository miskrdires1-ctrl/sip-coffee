"use client";

import { Coffee, Plus } from "lucide-react";
import type { ProductDTO } from "@/lib/types";
import { lx, type Copy, type Lang } from "@/lib/i18n";
import { formatETB } from "@/lib/money";
import { cn } from "@/lib/utils";

export function ProductCard({
  product,
  lang,
  t,
  onSelect,
  compact = false,
}: {
  product: ProductDTO;
  lang: Lang;
  t: Copy;
  onSelect: (product: ProductDTO) => void;
  compact?: boolean;
}) {
  const hasPriceRange = product.variants.length > 0;
  const minDelta = hasPriceRange ? Math.min(...product.variants.map((v) => v.priceDelta)) : 0;
  const price = product.basePrice + minDelta;
  const image = product.image ?? product.categoryImage;

  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      aria-label={lx(lang, product.name, product.nameAm)}
      className={cn(
        "card group flex h-full flex-col overflow-hidden text-left transition-all duration-300",
        product.isAvailable ? "hover:-translate-y-0.5 hover:shadow-xl hover:shadow-forest-950/10" : "cursor-pointer",
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream-200">
        {image ? (
          <img
            src={image}
            alt={lx(lang, product.name, product.nameAm)}
            loading="lazy"
            className={cn(
              "h-full w-full object-cover transition-transform duration-500",
              product.isAvailable ? "group-hover:scale-105" : "opacity-60 grayscale",
            )}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-forest-800 to-forest-950 text-cream-100/80">
            <Coffee size={30} strokeWidth={1.5} />
            <span className="font-display text-[11px] uppercase tracking-[0.22em] text-cream-100/60">Sip Coffee</span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.isPopular && (
            <span className="badge bg-gold-400 text-forest-950 shadow-sm">{t.menuPage.popular}</span>
          )}
          {product.isFeatured && !product.isPopular && (
            <span className="badge bg-forest-800 text-cream-50 shadow-sm">{t.menuPage.featured}</span>
          )}
        </div>
        {!product.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-forest-950/25">
            <span className="badge bg-cream-50/95 px-3 py-1 text-xs text-forest-900 shadow">{t.common.soldOut}</span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-[17px] font-semibold leading-snug text-forest-900">
          {lx(lang, product.name, product.nameAm)}
        </h3>
        {!compact && (
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-muted">
            {lx(lang, product.description, product.descriptionAm)}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="text-[15px] font-bold text-forest-800">
            {hasPriceRange && (
              <span className="mr-1 text-xs font-medium text-ink-muted">{t.common.from}</span>
            )}
            {formatETB(price, lang)}
          </span>
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
              product.isAvailable
                ? "bg-forest-800 text-cream-50 group-hover:bg-gold-400 group-hover:text-forest-950"
                : "bg-cream-200 text-ink-muted",
            )}
            aria-hidden="true"
          >
            <Plus size={16} />
          </span>
        </div>
      </div>
    </button>
  );
}
