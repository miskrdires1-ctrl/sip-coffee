"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "./CartProvider";
import { itemLineTotal } from "@/lib/cart";
import { lx } from "@/lib/i18n";
import { formatETB } from "@/lib/money";

export function CartDrawer() {
  const { items, count, subtotal, drawerOpen, closeDrawer, setQty, remove, lang, t } = useCart();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen, closeDrawer]);

  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={t.cart.title}>
      <button
        type="button"
        aria-label={t.common.close}
        onClick={closeDrawer}
        className="absolute inset-0 h-full w-full cursor-default bg-forest-950/50 backdrop-blur-[2px] animate-fade-in"
      />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-cream-50 shadow-2xl animate-slide-in-right">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag size={18} className="text-forest-700" />
            <h2 className="font-display text-xl font-semibold text-forest-900">{t.cart.title}</h2>
            {count > 0 && (
              <span className="badge bg-forest-800 text-cream-50">
                {count} {count === 1 ? t.cart.item : t.cart.items}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label={t.common.close}
            className="rounded-full p-2 text-ink-soft transition hover:bg-cream-200 hover:text-forest-900"
          >
            <X size={18} />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cream-200 text-forest-700">
              <ShoppingBag size={26} />
            </div>
            <p className="font-display text-lg font-semibold text-forest-900">{t.cart.empty}</p>
            <p className="text-sm text-ink-muted">{t.cart.emptyHint}</p>
            <Link href="/menu" onClick={closeDrawer} className="btn btn-primary btn-md mt-2">
              {t.cart.browse}
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line-soft overflow-y-auto px-5">
              {items.map((i) => (
                <li key={i.key} className="flex gap-3 py-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-cream-200">
                    {i.image ? (
                      <img src={i.image} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-ink-muted">
                        <ShoppingBag size={20} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold leading-snug text-ink">{lx(lang, i.name, i.nameAm)}</p>
                      <button
                        type="button"
                        onClick={() => remove(i.key)}
                        aria-label={t.common.remove}
                        className="rounded-md p-1 text-ink-muted transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    {(i.variantName || i.addOns.length > 0) && (
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                        {[
                          i.variantName ? lx(lang, i.variantName, i.variantNameAm) : null,
                          ...i.addOns.map((a) => `+ ${lx(lang, a.name, a.nameAm)}`),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    {i.instructions && <p className="mt-0.5 text-xs italic text-ink-muted">“{i.instructions}”</p>}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-full border border-line bg-white">
                        <button
                          type="button"
                          onClick={() => setQty(i.key, i.quantity - 1)}
                          className="p-2 text-ink-soft transition hover:text-forest-800"
                          aria-label="-"
                        >
                          <Minus size={13} />
                        </button>
                        <span className="min-w-6 text-center text-sm font-semibold">{i.quantity}</span>
                        <button
                          type="button"
                          onClick={() => setQty(i.key, i.quantity + 1)}
                          className="p-2 text-ink-soft transition hover:text-forest-800"
                          aria-label="+"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-forest-900">{formatETB(itemLineTotal(i), lang)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line bg-white px-5 py-4">
              <div className="flex items-center justify-between text-base font-semibold text-forest-900">
                <span>{t.common.subtotal}</span>
                <span>{formatETB(subtotal, lang)}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{t.cart.note}</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link href="/cart" onClick={closeDrawer} className="btn btn-soft btn-md">
                  {t.common.viewCart}
                </Link>
                <Link href="/checkout" onClick={closeDrawer} className="btn btn-primary btn-md">
                  {t.cart.checkout}
                </Link>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
