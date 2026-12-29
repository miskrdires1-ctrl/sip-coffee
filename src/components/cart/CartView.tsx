"use client";

import Link from "next/link";
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { itemLineTotal, itemUnitTotal } from "@/lib/cart";
import { lx } from "@/lib/i18n";
import { formatETB } from "@/lib/money";

export function CartView() {
  const { items, count, subtotal, setQty, remove, clear, hydrated, lang, t } = useCart();

  if (!hydrated) {
    return <div className="wrap py-16 text-center text-sm text-ink-muted">{t.common.loading}</div>;
  }

  if (items.length === 0) {
    return (
      <div className="wrap py-16 sm:py-24">
        <div className="mx-auto flex max-w-md flex-col items-center rounded-3xl border border-dashed border-line bg-cream-50 px-6 py-16 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-200 text-forest-700">
            <ShoppingBag size={26} />
          </div>
          <h1 className="mt-4 font-display text-2xl font-semibold text-forest-950">{t.cart.empty}</h1>
          <p className="mt-1.5 text-sm text-ink-muted">{t.cart.emptyHint}</p>
          <Link href="/menu" className="btn btn-primary btn-md mt-6">
            {t.cart.browse}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap py-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{t.common.cart}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-forest-950 sm:text-4xl">
            {t.cart.title}
            <span className="ml-3 align-middle text-base font-medium text-ink-muted">
              {count} {count === 1 ? t.cart.item : t.cart.items}
            </span>
          </h1>
        </div>
        <button type="button" onClick={clear} className="btn btn-ghost btn-sm text-ink-soft">
          <Trash2 size={14} />
          {t.cart.clear}
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white px-5">
          {items.map((i) => (
            <li key={i.key} className="flex gap-4 py-5">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-cream-200 sm:h-24 sm:w-24">
                {i.image ? (
                  <img src={i.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-muted">
                    <ShoppingBag size={22} />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      href={i.slug ? `/menu/${i.slug}` : "/menu"}
                      className="font-display text-lg font-semibold leading-snug text-forest-900 hover:underline"
                    >
                      {lx(lang, i.name, i.nameAm)}
                    </Link>
                    {(i.variantName || i.addOns.length > 0) && (
                      <p className="mt-0.5 text-sm text-ink-muted">
                        {[
                          i.variantName ? lx(lang, i.variantName, i.variantNameAm) : null,
                          ...i.addOns.map((a) => `+ ${lx(lang, a.name, a.nameAm)}`),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    {i.instructions && <p className="mt-0.5 text-sm italic text-ink-muted">“{i.instructions}”</p>}
                    <p className="mt-1 text-xs text-ink-muted">
                      {formatETB(itemUnitTotal(i), lang)} / {t.cart.item}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(i.key)}
                    aria-label={t.common.remove}
                    className="rounded-md p-1.5 text-ink-muted transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded-full border border-line bg-cream-50">
                    <button
                      type="button"
                      onClick={() => setQty(i.key, i.quantity - 1)}
                      className="p-2.5 text-ink-soft transition hover:text-forest-800"
                      aria-label="-"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="min-w-7 text-center text-sm font-semibold">{i.quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQty(i.key, i.quantity + 1)}
                      className="p-2.5 text-ink-soft transition hover:text-forest-800"
                      aria-label="+"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <span className="text-base font-bold text-forest-900">{formatETB(itemLineTotal(i), lang)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <h2 className="font-display text-xl font-semibold text-forest-900">{t.checkout.summaryTitle}</h2>
            <dl className="mt-4 space-y-2.5 text-[15px]">
              <div className="flex justify-between">
                <dt className="text-ink-soft">{t.common.subtotal}</dt>
                <dd className="font-semibold text-ink">{formatETB(subtotal, lang)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-relaxed text-ink-muted">{t.cart.note}</p>
            <Link href="/checkout" className="btn btn-primary btn-lg mt-5 w-full">
              {t.cart.checkout}
            </Link>
            <Link href="/menu" className="btn btn-ghost btn-md mt-2 w-full">
              <ArrowLeft size={15} />
              {t.common.continueShopping}
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
