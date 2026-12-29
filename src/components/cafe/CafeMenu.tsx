"use client";

import { useEffect, useMemo, useState } from "react";
import { Coffee, Eye, Search, UtensilsCrossed, X } from "lucide-react";
import type { CategoryDTO, ProductDTO } from "@/lib/types";
import { fmt, lx, type Copy, type Lang } from "@/lib/i18n";
import { formatETB } from "@/lib/money";
import { cn } from "@/lib/utils";

export function CafeMenu({
  categories,
  products,
  lang,
  t,
  tc,
}: {
  categories: CategoryDTO[];
  products: ProductDTO[];
  lang: Lang;
  t: Copy["menuPage"];
  tc: Copy;
}) {
  const cafe = tc.cafe;
  const [active, setActive] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ProductDTO | null>(null);

  const q = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (active !== "all" && p.categorySlug !== active) return false;
      if (!q) return true;
      return [p.name, p.nameAm, p.description, p.descriptionAm, p.categoryName, p.categoryNameAm].some((s) =>
        (s || "").toLowerCase().includes(q),
      );
    });
  }, [products, active, q]);

  const grouped = active === "all" && !q;
  const sections = useMemo(() => {
    if (!grouped) return [];
    return categories
      .map((c) => ({ category: c, items: filtered.filter((p) => p.categoryId === c.id) }))
      .filter((s) => s.items.length > 0);
  }, [grouped, categories, filtered]);

  const pickCategory = (slug: string) => {
    setActive(slug);
    requestAnimationFrame(() => {
      const el = document.getElementById("cafe-list");
      if (!el) return;
      const y = el.getBoundingClientRect().top + window.scrollY - 128;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    });
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-cream-50 to-cream-100">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold-200/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-forest-200/40 blur-3xl" />
        <div className="wrap relative py-9 sm:py-12">
          <p className="eyebrow animate-fade-up">{cafe.kicker}</p>
          <h1 className="mt-2.5 animate-fade-up font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-5xl" style={{ animationDelay: "60ms" }}>
            {cafe.title}
          </h1>
          <p className="mt-3 max-w-2xl animate-fade-up text-[15px] leading-relaxed text-ink-soft" style={{ animationDelay: "120ms" }}>
            {cafe.subtitle}
          </p>
          <p className="mt-4 inline-flex animate-fade-up items-center gap-1.5 rounded-full border border-forest-200 bg-forest-50 px-3.5 py-1.5 text-xs font-semibold text-forest-800" style={{ animationDelay: "180ms" }}>
            <Eye size={14} className="shrink-0" />
            {cafe.viewOnly}
          </p>
        </div>
      </section>

      <div className="sticky top-[61px] z-30 border-b border-line bg-cream-100/95 backdrop-blur-md">
        <div className="wrap py-3">
          <div className="relative w-full">
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={cafe.searchPlaceholder}
              aria-label={cafe.searchLabel}
              className="input !rounded-full !py-2 !pl-10 !pr-9 text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={cafe.clearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted hover:text-forest-900"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <nav className="no-scrollbar -mx-4 mt-2.5 flex gap-2 overflow-x-auto px-4" aria-label={t.allCategories}>
            <button
              type="button"
              onClick={() => pickCategory("all")}
              aria-pressed={active === "all"}
              className={cn(
                "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition",
                active === "all"
                  ? "border-forest-800 bg-forest-800 text-cream-50"
                  : "border-line bg-white text-ink-soft hover:border-forest-300 hover:text-forest-900",
              )}
            >
              {cafe.allCategories}
              <span className={cn("ml-1.5 text-xs", active === "all" ? "text-gold-300" : "text-ink-muted")}>{products.length}</span>
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pickCategory(c.slug)}
                aria-pressed={active === c.slug}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium transition",
                  active === c.slug
                    ? "border-forest-800 bg-forest-800 text-cream-50"
                    : "border-line bg-white text-ink-soft hover:border-forest-300 hover:text-forest-900",
                )}
              >
                {lx(lang, c.name, c.nameAm)}
                <span className={cn("ml-1.5 text-xs", active === c.slug ? "text-gold-300" : "text-ink-muted")}>{c.productCount}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div id="cafe-list" className="wrap py-7 sm:py-9">
        <p className="mb-5 text-sm text-ink-muted" aria-live="polite">
          {fmt(cafe.resultsCount, { n: filtered.length })}
          {active !== "all" && (
            <>
              {" · "}
              <span className="font-medium text-forest-800">
                {lx(lang, categories.find((c) => c.slug === active)?.name ?? "", categories.find((c) => c.slug === active)?.nameAm)}
              </span>
            </>
          )}
        </p>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-cream-50 px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-cream-200 text-forest-700">
              <UtensilsCrossed size={24} />
            </div>
            <p className="mt-4 font-display text-xl font-semibold text-forest-900">{cafe.noResults}</p>
            <p className="mt-1 text-sm text-ink-muted">{cafe.noResultsHint}</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActive("all");
              }}
              className="btn btn-soft btn-md mt-5"
            >
              {cafe.clearSearch}
            </button>
          </div>
        ) : grouped ? (
          <div className="space-y-12">
            {sections.map(({ category, items }) => (
              <section key={category.id} id={`cat-${category.slug}`} className="scroll-mt-40">
                <div className="mb-4 flex items-end justify-between gap-4 border-b border-line pb-2.5">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-forest-950">{lx(lang, category.name, category.nameAm)}</h2>
                    {(category.description || category.descriptionAm) && (
                      <p className="mt-1 text-sm text-ink-muted">{lx(lang, category.description ?? "", category.descriptionAm)}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-xs font-medium text-ink-muted">{fmt(cafe.itemCount, { n: items.length })}</span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                  {items.map((p, i) => (
                    <CafeCard key={p.id} product={p} lang={lang} tc={tc} index={i} onSelect={setSelected} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((p, i) => (
              <CafeCard key={p.id} product={p} lang={lang} tc={tc} index={i} onSelect={setSelected} />
            ))}
          </div>
        )}
      </div>

      {selected && <CafeDialog product={selected} lang={lang} tc={tc} onClose={() => setSelected(null)} />}
    </>
  );
}

function CafeCard({
  product,
  lang,
  tc,
  index,
  onSelect,
}: {
  product: ProductDTO;
  lang: Lang;
  tc: Copy;
  index: number;
  onSelect: (p: ProductDTO) => void;
}) {
  const hasVariants = product.variants.length > 0;
  const minDelta = hasVariants ? Math.min(...product.variants.map((v) => v.priceDelta)) : 0;
  const price = product.basePrice + minDelta;
  const image = product.image ?? product.categoryImage;

  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      aria-label={lx(lang, product.name, product.nameAm)}
      className="card group flex h-full animate-fade-up flex-col overflow-hidden text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-forest-950/10"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-cream-200">
        {image ? (
          <img
            src={image}
            alt={lx(lang, product.name, product.nameAm)}
            loading="lazy"
            className={cn("h-full w-full object-cover transition-transform duration-500 group-hover:scale-105", !product.isAvailable && "opacity-60 grayscale")}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-forest-800 to-forest-950 text-cream-100/70">
            <Coffee size={28} strokeWidth={1.5} />
          </div>
        )}
        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
          {product.isAvailable && product.isPopular && <span className="badge bg-gold-400 text-forest-950 shadow-sm">{tc.menuPage.popular}</span>}
          {product.isAvailable && !product.isPopular && product.isFeatured && (
            <span className="badge bg-forest-800 text-cream-50 shadow-sm">{tc.menuPage.featured}</span>
          )}
        </div>
        {!product.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-forest-950/25">
            <span className="badge bg-cream-50/95 px-3 py-1 text-xs text-forest-900 shadow">{tc.common.soldOut}</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <h3 className="font-display text-[15px] font-semibold leading-snug text-forest-900 sm:text-[17px]">{lx(lang, product.name, product.nameAm)}</h3>
        <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-ink-muted sm:text-[13px]">{lx(lang, product.description, product.descriptionAm)}</p>
        <div className="mt-auto pt-2.5 text-[15px] font-bold text-forest-800">
          {hasVariants && <span className="mr-1 text-xs font-medium text-ink-muted">{tc.common.from}</span>}
          {formatETB(price, lang)}
        </div>
      </div>
    </button>
  );
}

function CafeDialog({ product, lang, tc, onClose }: { product: ProductDTO; lang: Lang; tc: Copy; onClose: () => void }) {
  const cafe = tc.cafe;
  const image = product.image ?? product.categoryImage;
  const name = lx(lang, product.name, product.nameAm);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={name}>
      <div className="absolute inset-0 animate-fade-in bg-forest-950/55 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative flex max-h-[92dvh] w-full animate-scale-in flex-col overflow-hidden rounded-t-3xl bg-cream-50 shadow-2xl sm:max-w-lg sm:rounded-3xl">
        <div className="relative">
          {image ? (
            <img src={image} alt={name} className="h-48 w-full object-cover sm:h-56" />
          ) : (
            <div className="flex h-40 w-full items-center justify-center bg-gradient-to-br from-forest-800 to-forest-950 text-cream-100/70">
              <Coffee size={34} strokeWidth={1.5} />
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={tc.common.close}
            className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-forest-950/60 text-white backdrop-blur transition hover:bg-forest-950/85"
          >
            <X size={18} />
          </button>
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {product.isAvailable && product.isPopular && <span className="badge bg-gold-400 text-forest-950 shadow-sm">{tc.menuPage.popular}</span>}
            {!product.isAvailable && <span className="badge bg-cream-50/95 px-3 py-1 text-xs text-forest-900 shadow">{tc.common.soldOut}</span>}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-gold-700">{lx(lang, product.categoryName, product.categoryNameAm)}</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-forest-950">{name}</h2>
          {(product.description || product.descriptionAm) && (
            <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{lx(lang, product.description, product.descriptionAm)}</p>
          )}

          <div className="mt-4 rounded-2xl border border-line bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{cafe.optionsTitle}</p>
            <ul className="mt-2 divide-y divide-line-soft text-sm">
              {product.variants.length > 0 ? (
                product.variants.map((v) => (
                  <li key={v.id} className={cn("flex items-center justify-between gap-3 py-2", !v.isAvailable && "opacity-50")}>
                    <span className="text-forest-950">
                      {lx(lang, v.name, v.nameAm)}
                      {!v.isAvailable && <span className="ml-1.5 text-xs text-ink-muted">({tc.common.unavailable})</span>}
                    </span>
                    <span className="font-semibold text-forest-900">{formatETB(product.basePrice + v.priceDelta, lang)}</span>
                  </li>
                ))
              ) : (
                <li className="flex items-center justify-between gap-3 py-2">
                  <span className="text-forest-950">{cafe.baseOption}</span>
                  <span className="font-semibold text-forest-900">{formatETB(product.basePrice, lang)}</span>
                </li>
              )}
            </ul>

            {product.addOns.length > 0 && (
              <>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-ink-muted">{cafe.addOnsTitle}</p>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {product.addOns.map((a) => (
                    <li key={a.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-cream-50 px-2.5 py-1 text-xs text-forest-900">
                      {lx(lang, a.name, a.nameAm)}
                      <span className="font-semibold text-forest-700">+{formatETB(a.price, lang)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-ink-muted">{cafe.askAtCounter}</p>
            <button type="button" onClick={onClose} className="btn btn-primary btn-md">
              {tc.common.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
