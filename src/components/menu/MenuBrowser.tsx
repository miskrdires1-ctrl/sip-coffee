"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, UtensilsCrossed, X } from "lucide-react";
import type { CategoryDTO, ProductDTO } from "@/lib/types";
import { fmt, lx, type Copy, type Lang } from "@/lib/i18n";
import { useCart } from "@/components/cart/CartProvider";
import { Reveal } from "@/components/site/Reveal";
import { ProductCard } from "./ProductCard";
import { ProductDialog } from "./ProductDialog";
import { cn } from "@/lib/utils";

export function MenuBrowser({
  categories,
  products,
  lang,
  t,
}: {
  categories: CategoryDTO[];
  products: ProductDTO[];
  lang: Lang;
  t: Copy;
}) {
  const { t: cartT } = useCart();
  const tc = t ?? cartT;
  const [active, setActive] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ProductDTO | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();

  useEffect(() => {
    const applyHash = () => {
      const h = window.location.hash.replace(/^#/, "");
      if (h.startsWith("cat-")) {
        const slug = h.slice(4);
        if (categories.some((c) => c.slug === slug)) setActive(slug);
      }
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, [categories]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (active !== "all" && p.categorySlug !== active) return false;
      if (!q) return true;
      return [p.name, p.nameAm, p.description, p.descriptionAm, p.categoryName, p.categoryNameAm]
        .some((s) => (s || "").toLowerCase().includes(q));
    });
  }, [products, active, q]);

  const grouped = active === "all" && !q;

  const sections = useMemo(() => {
    if (!grouped) return [];
    return categories
      .map((c) => ({ category: c, items: filtered.filter((p) => p.categoryId === c.id) }))
      .filter((s) => s.items.length > 0);
  }, [grouped, categories, filtered]);

  const selectCategory = (slug: string) => {
    setActive(slug);
    requestAnimationFrame(() => {
      const el = listRef.current;
      if (!el) return;
      const y = el.getBoundingClientRect().top + window.scrollY - 140;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    });
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-cream-50 to-cream-100">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold-200/30 blur-3xl" />
        <div className="wrap relative py-12 sm:py-16">
          <p className="eyebrow animate-fade-up">{t.menuPage.kicker}</p>
          <h1 className="mt-3 animate-fade-up font-display text-4xl font-semibold tracking-tight text-forest-950 sm:text-5xl" style={{ animationDelay: "70ms" }}>
            {t.menuPage.title}
          </h1>
          <p className="mt-3 max-w-2xl animate-fade-up text-[15px] leading-relaxed text-ink-soft" style={{ animationDelay: "140ms" }}>{t.menuPage.intro}</p>
        </div>
      </section>

      <div className="sticky top-[68px] z-40 border-b border-line bg-cream-100/95 backdrop-blur-md">
        <div className="wrap py-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative w-full lg:w-80 lg:shrink-0">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.menuPage.searchPlaceholder}
                aria-label={t.menuPage.searchLabel}
                className="input !rounded-full !py-2 !pl-10 !pr-9 text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t.menuPage.clearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted hover:text-forest-900"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <nav className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-1 lg:flex-wrap lg:overflow-visible lg:px-0" aria-label={t.menuPage.allCategories}>
              <button
                type="button"
                onClick={() => selectCategory("all")}
                aria-pressed={active === "all"}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition",
                  active === "all"
                    ? "border-forest-800 bg-forest-800 text-cream-50"
                    : "border-line bg-white text-ink-soft hover:border-forest-300 hover:text-forest-900",
                )}
              >
                {t.menuPage.allCategories}
                <span className={cn("ml-1.5 text-xs", active === "all" ? "text-gold-300" : "text-ink-muted")}>
                  {products.length}
                </span>
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectCategory(c.slug)}
                  aria-pressed={active === c.slug}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition",
                    active === c.slug
                      ? "border-forest-800 bg-forest-800 text-cream-50"
                      : "border-line bg-white text-ink-soft hover:border-forest-300 hover:text-forest-900",
                  )}
                >
                  {lx(lang, c.name, c.nameAm)}
                  <span className={cn("ml-1.5 text-xs", active === c.slug ? "text-gold-300" : "text-ink-muted")}>
                    {c.productCount}
                  </span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>

      <div id="categories" ref={listRef} className="wrap scroll-mt-36 py-8 sm:py-10">
        <p className="mb-6 text-sm text-ink-muted" aria-live="polite">
          {fmt(t.menuPage.resultsCount, { n: filtered.length })}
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
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-cream-50 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-cream-200 text-forest-700">
              <UtensilsCrossed size={24} />
            </div>
            <p className="mt-4 font-display text-xl font-semibold text-forest-900">{t.menuPage.noResults}</p>
            <p className="mt-1 text-sm text-ink-muted">{t.menuPage.noResultsHint}</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActive("all");
              }}
              className="btn btn-soft btn-md mt-5"
            >
              {t.menuPage.clearSearch}
            </button>
          </div>
        ) : grouped ? (
          <div className="space-y-14">
            {sections.map(({ category, items }) => (
              <section key={category.id} id={`cat-${category.slug}`} className="scroll-mt-40">
                <div className="mb-5 flex items-end justify-between gap-4 border-b border-line pb-3">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-forest-950 sm:text-[28px]">
                      {lx(lang, category.name, category.nameAm)}
                    </h2>
                    {(category.description || category.descriptionAm) && (
                      <p className="mt-1 text-sm text-ink-muted">
                        {lx(lang, category.description ?? "", category.descriptionAm)}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-xs font-medium text-ink-muted">
                    {fmt(t.menuPage.itemCount, { n: items.length })}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {items.map((p, i) => (
                    <Reveal key={p.id} delay={(i % 4) * 70} className="h-full">
                      <ProductCard product={p} lang={lang} t={t} onSelect={setSelected} />
                    </Reveal>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((p, i) => (
              <Reveal key={p.id} delay={(i % 8) * 50} className="h-full">
                <ProductCard product={p} lang={lang} t={t} onSelect={setSelected} />
              </Reveal>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <ProductDialog
          key={selected.id}
          product={selected}
          lang={lang}
          t={tc}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
