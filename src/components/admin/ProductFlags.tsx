"use client";

import { useState, useTransition } from "react";
import { Loader2, Star, TrendingUp, Check } from "lucide-react";
import { setProductFlag, type ProductFlag } from "@/app/admin/(dash)/menu/actions";
import { cn } from "@/lib/utils";

export function ProductFlags({
  id,
  isAvailable,
  isFeatured,
  isPopular,
}: {
  id: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isPopular: boolean;
}) {
  const [state, setState] = useState({ isAvailable, isFeatured, isPopular });
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  function toggle(field: ProductFlag) {
    const next = !state[field];
    setErr(null);
    setState((s) => ({ ...s, [field]: next }));
    startTransition(async () => {
      const res = await setProductFlag(id, field, next);
      if (!res.ok) {
        setState((s) => ({ ...s, [field]: !next }));
        setErr(res.error);
      }
    });
  }

  const chip =
    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-60";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={pending}
        onClick={() => toggle("isAvailable")}
        className={cn(
          chip,
          state.isAvailable
            ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100",
        )}
        title={state.isAvailable ? "Available — click to mark sold out" : "Sold out — click to make available"}
      >
        {state.isAvailable ? <Check size={12} /> : <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />}
        {state.isAvailable ? "Available" : "Sold out"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => toggle("isFeatured")}
        className={cn(
          chip,
          state.isFeatured ? "border-gold-400 bg-gold-100 text-gold-700 hover:bg-gold-200" : "border-line bg-white text-ink-muted hover:text-ink-soft",
        )}
        title="Show in featured sections"
      >
        <Star size={12} className={state.isFeatured ? "fill-current" : ""} />
        Featured
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => toggle("isPopular")}
        className={cn(
          chip,
          state.isPopular ? "border-forest-300 bg-forest-50 text-forest-800 hover:bg-forest-100" : "border-line bg-white text-ink-muted hover:text-ink-soft",
        )}
        title="Show in popular picks"
      >
        <TrendingUp size={12} />
        Popular
      </button>
      {pending && <Loader2 size={13} className="animate-spin text-ink-muted" />}
      {err && <span className="text-xs text-rose-600">{err}</span>}
    </div>
  );
}
