"use client";

import { useMemo, useState } from "react";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import type { ProductDTO } from "@/lib/types";
import { lx, type Copy, type Lang } from "@/lib/i18n";
import { formatETB } from "@/lib/money";
import { useCart } from "@/components/cart/CartProvider";
import { cn } from "@/lib/utils";

export function ProductOrderPanel({
  product,
  lang,
  t,
}: {
  product: ProductDTO;
  lang: Lang;
  t: Copy;
}) {
  const { add } = useCart();
  const defaultVariant = product.variants.find((v) => v.isDefault) ?? product.variants[0] ?? null;
  const [variantId, setVariantId] = useState<string | null>(defaultVariant?.id ?? null);
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [instructions, setInstructions] = useState("");

  const variant = product.variants.find((v) => v.id === variantId) ?? null;
  const selectedAddOns = useMemo(
    () => product.addOns.filter((a) => addOnIds.includes(a.id)),
    [product.addOns, addOnIds],
  );
  const unitPrice = product.basePrice + (variant?.priceDelta ?? 0);
  const addOnSum = selectedAddOns.reduce((s, a) => s + a.price, 0);
  const total = (unitPrice + addOnSum) * qty;

  const toggleAddOn = (id: string) =>
    setAddOnIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  if (!product.isAvailable) {
    return (
      <div className="rounded-2xl border border-line bg-cream-200/60 p-5">
        <p className="font-display text-lg font-semibold text-forest-900">{t.product.unavailableTitle}</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{t.product.unavailableText}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {product.variants.length > 0 && (
        <fieldset>
          <legend className="label">{t.product.chooseSize}</legend>
          <div className="grid grid-cols-2 gap-2 sm:max-w-sm">
            {product.variants.map((v) => {
              const active = v.id === variantId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVariantId(v.id)}
                  aria-pressed={active}
                  className={cn(
                    "flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition",
                    active
                      ? "border-forest-800 bg-forest-800 text-cream-50"
                      : "border-line bg-white text-ink hover:border-forest-300",
                  )}
                >
                  <span>{lx(lang, v.name, v.nameAm)}</span>
                  <span className={cn("text-xs", active ? "text-gold-300" : "text-ink-muted")}>
                    {v.priceDelta > 0 ? `+${formatETB(v.priceDelta, lang)}` : formatETB(product.basePrice, lang)}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {product.addOns.length > 0 && (
        <fieldset>
          <legend className="label">{t.product.addOns}</legend>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {product.addOns.map((a) => {
              const active = addOnIds.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleAddOn(a.id)}
                  aria-pressed={active}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition",
                    active ? "border-forest-700 bg-forest-50" : "border-line bg-white hover:border-forest-300",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-5 w-5 items-center justify-center rounded-md border transition",
                        active ? "border-forest-800 bg-forest-800 text-cream-50" : "border-line bg-white",
                      )}
                    >
                      {active && <Check size={13} />}
                    </span>
                    <span className="font-medium text-ink">{lx(lang, a.name, a.nameAm)}</span>
                  </span>
                  <span className="text-xs font-semibold text-ink-soft">+{formatETB(a.price, lang)}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor="detail-instructions" className="label">
          {t.product.instructions} <span className="font-normal text-ink-muted">({t.common.optional})</span>
        </label>
        <textarea
          id="detail-instructions"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          maxLength={300}
          rows={2}
          placeholder={t.common.specialInstructionsPh}
          className="input resize-none"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-full border border-line bg-white">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="p-3 text-ink-soft transition hover:text-forest-800 disabled:opacity-40"
            aria-label="-"
            disabled={qty <= 1}
          >
            <Minus size={15} />
          </button>
          <span className="min-w-8 text-center text-sm font-semibold" aria-live="polite">{qty}</span>
          <button
            type="button"
            onClick={() => setQty((q) => Math.min(99, q + 1))}
            className="p-3 text-ink-soft transition hover:text-forest-800"
            aria-label="+"
          >
            <Plus size={15} />
          </button>
        </div>
        <button
          type="button"
          onClick={() =>
            add({
              productId: product.id,
              slug: product.slug,
              name: product.name,
              nameAm: product.nameAm,
              image: product.image ?? product.categoryImage,
              variantId: variant?.id ?? null,
              variantName: variant?.name ?? null,
              variantNameAm: variant?.nameAm ?? null,
              unitPrice,
              addOns: selectedAddOns.map((a) => ({ id: a.id, name: a.name, nameAm: a.nameAm, price: a.price })),
              quantity: qty,
              instructions,
            })
          }
          className="btn btn-primary btn-lg flex-1 sm:flex-none"
        >
          <ShoppingBag size={17} />
          {t.product.addToCart} · {formatETB(total, lang)}
        </button>
      </div>
    </div>
  );
}
