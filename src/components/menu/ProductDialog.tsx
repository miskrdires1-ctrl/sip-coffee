"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Coffee, Minus, Plus, ShoppingBag, X } from "lucide-react";
import type { ProductDTO } from "@/lib/types";
import { lx, type Copy, type Lang } from "@/lib/i18n";
import { formatETB } from "@/lib/money";
import { useCart } from "@/components/cart/CartProvider";
import { cn } from "@/lib/utils";

export function ProductDialog({
  product,
  lang,
  t,
  onClose,
}: {
  product: ProductDTO;
  lang: Lang;
  t: Copy;
  onClose: () => void;
}) {
  const { add } = useCart();
  const defaultVariant = product.variants.find((v) => v.isDefault) ?? product.variants[0] ?? null;
  const [variantId, setVariantId] = useState<string | null>(defaultVariant?.id ?? null);
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [instructions, setInstructions] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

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

  const handleAdd = () => {
    if (!product.isAvailable) return;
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
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={lx(lang, product.name, product.nameAm)}>
      <button
        type="button"
        aria-label={t.common.close}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-forest-950/55 backdrop-blur-[2px] animate-fade-in"
      />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-cream-50 shadow-2xl animate-scale-in sm:rounded-3xl">
        <div className="relative h-44 shrink-0 bg-cream-200 sm:h-52">
          {(product.image ?? product.categoryImage) ? (
            <img
              src={(product.image ?? product.categoryImage) as string}
              alt={lx(lang, product.name, product.nameAm)}
              className={cn("h-full w-full object-cover", !product.isAvailable && "opacity-60 grayscale")}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-forest-800 to-forest-950 text-cream-100/80">
              <Coffee size={34} strokeWidth={1.5} />
              <span className="font-display text-xs uppercase tracking-[0.22em] text-cream-100/60">Sip Coffee</span>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="absolute right-3 top-3 rounded-full bg-forest-950/60 p-2 text-cream-50 backdrop-blur transition hover:bg-forest-950/80"
          >
            <X size={17} />
          </button>
          <div className="absolute left-3 top-3 flex gap-1.5">
            {product.isPopular && <span className="badge bg-gold-400 text-forest-950">{t.menuPage.popular}</span>}
            {product.isFeatured && <span className="badge bg-forest-800 text-cream-50">{t.menuPage.featured}</span>}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <h2 className="font-display text-2xl font-semibold leading-tight text-forest-900">
            {lx(lang, product.name, product.nameAm)}
          </h2>
          <p className="mt-1 text-sm font-semibold text-gold-600">
            {formatETB(unitPrice, lang)}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            {lx(lang, product.description, product.descriptionAm)}
          </p>

          {!product.isAvailable ? (
            <div className="mt-5 rounded-2xl border border-line bg-cream-200/60 p-4">
              <p className="font-semibold text-forest-900">{t.product.unavailableTitle}</p>
              <p className="mt-1 text-sm text-ink-soft">{t.product.unavailableText}</p>
            </div>
          ) : (
            <>
              {product.variants.length > 0 && (
                <fieldset className="mt-5">
                  <legend className="label">{t.product.chooseSize}</legend>
                  <div className="grid grid-cols-2 gap-2">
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
                <fieldset className="mt-5">
                  <legend className="label">{t.product.addOns}</legend>
                  <div className="space-y-1.5">
                    {product.addOns.map((a) => {
                      const active = addOnIds.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => toggleAddOn(a.id)}
                          aria-pressed={active}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition",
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

              <div className="mt-5">
                <label htmlFor="product-instructions" className="label">
                  {t.product.instructions}{" "}
                  <span className="font-normal text-ink-muted">({t.common.optional})</span>
                </label>
                <textarea
                  id="product-instructions"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  maxLength={300}
                  rows={2}
                  placeholder={t.common.specialInstructionsPh}
                  className="input resize-none"
                />
              </div>
            </>
          )}
        </div>

        {product.isAvailable && (
          <div className="flex shrink-0 items-center gap-3 border-t border-line bg-white px-5 py-4 sm:px-6">
            <div className="inline-flex items-center rounded-full border border-line bg-cream-50">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-2.5 text-ink-soft transition hover:text-forest-800 disabled:opacity-40"
                aria-label="-"
                disabled={qty <= 1}
              >
                <Minus size={15} />
              </button>
              <span className="min-w-8 text-center text-sm font-semibold" aria-live="polite">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(99, q + 1))}
                className="p-2.5 text-ink-soft transition hover:text-forest-800"
                aria-label="+"
              >
                <Plus size={15} />
              </button>
            </div>
            <button type="button" onClick={handleAdd} className="btn btn-primary btn-md flex-1">
              <ShoppingBag size={16} />
              {t.product.addToCart} · {formatETB(total, lang)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
