"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { deleteOffer, saveOffer, setOfferActive } from "@/app/admin/(dash)/offers/actions";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { cn } from "@/lib/utils";

export type OfferStatus = "live" | "scheduled" | "expired" | "inactive";

export type OfferRow = {
  id: string;
  title: string;
  titleAm: string;
  description: string;
  descriptionAm: string;
  badge: string;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  startsAt: string;
  endsAt: string;
  status: OfferStatus;
};

type Draft = {
  id?: string;
  title: string;
  titleAm: string;
  description: string;
  descriptionAm: string;
  badge: string;
  image: string | null;
  isActive: boolean;
  sortOrder: string;
  startsAt: string;
  endsAt: string;
};

const STATUS_STYLE: Record<OfferStatus, { label: string; cls: string }> = {
  live: { label: "Live on website", cls: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  scheduled: { label: "Scheduled", cls: "border-sky-200 bg-sky-50 text-sky-800" },
  expired: { label: "Expired", cls: "border-amber-200 bg-amber-50 text-amber-800" },
  inactive: { label: "Hidden", cls: "border-stone-300 bg-stone-100 text-stone-600" },
};

export function OffersManager({ offers }: { offers: OfferRow[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  function openNew() {
    setError(null);
    setDraft({
      title: "",
      titleAm: "",
      description: "",
      descriptionAm: "",
      badge: "",
      image: null,
      isActive: true,
      sortOrder: String((offers.at(-1)?.sortOrder ?? 0) + 1),
      startsAt: "",
      endsAt: "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openEdit(o: OfferRow) {
    setError(null);
    setDraft({
      id: o.id,
      title: o.title,
      titleAm: o.titleAm,
      description: o.description,
      descriptionAm: o.descriptionAm,
      badge: o.badge,
      image: o.image,
      isActive: o.isActive,
      sortOrder: String(o.sortOrder),
      startsAt: o.startsAt,
      endsAt: o.endsAt,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    if (draft.title.trim().length < 2) return setError("Offer title is required.");
    if (!draft.description.trim()) return setError("Describe the offer so customers know what they get.");
    if (draft.startsAt && draft.endsAt && draft.endsAt < draft.startsAt) return setError("The end date cannot be before the start date.");
    startTransition(async () => {
      const res = await saveOffer({
        id: draft.id ?? null,
        title: draft.title,
        titleAm: draft.titleAm,
        description: draft.description,
        descriptionAm: draft.descriptionAm,
        badge: draft.badge,
        image: draft.image,
        isActive: draft.isActive,
        sortOrder: Number(draft.sortOrder) || 0,
        startsAt: draft.startsAt,
        endsAt: draft.endsAt,
      });
      if (res.ok) {
        setDraft(null);
        router.refresh();
      } else setError(res.error);
    });
  }

  function act(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setRowError(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setRowError(res.error ?? "Action failed.");
      setConfirmId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button type="button" className="btn btn-primary btn-sm" onClick={openNew}>
          <Plus size={15} />
          Add offer
        </button>
      </div>

      {draft && (
        <form onSubmit={submit} className="card border-forest-200 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-forest-950">{draft.id ? `Edit “${draft.title}”` : "New offer"}</h2>
            <button type="button" className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-100" onClick={() => setDraft(null)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          {error && (
            <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800" role="alert">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="of-title">Title (English) *</label>
              <input id="of-title" className="input" value={draft.title} onChange={(e) => set("title", e.target.value)} maxLength={100} required />
            </div>
            <div>
              <label className="label" htmlFor="of-titleAm">Title (Amharic)</label>
              <input id="of-titleAm" className="input" lang="am" value={draft.titleAm} onChange={(e) => set("titleAm", e.target.value)} maxLength={120} />
            </div>
            <div>
              <label className="label" htmlFor="of-desc">Description (English) *</label>
              <textarea id="of-desc" className="input min-h-20" value={draft.description} onChange={(e) => set("description", e.target.value)} maxLength={600} required />
              <p className="hint">Describe exactly what is included — e.g. “Buy any two large coffees and get a pastry free, Mon–Fri before 11:00.”</p>
            </div>
            <div>
              <label className="label" htmlFor="of-descAm">Description (Amharic)</label>
              <textarea id="of-descAm" className="input min-h-20" lang="am" value={draft.descriptionAm} onChange={(e) => set("descriptionAm", e.target.value)} maxLength={700} />
            </div>
            <div className="sm:col-span-2">
              <ImageUpload value={draft.image} onChange={(url) => set("image", url)} label="Offer image" hint="Optional. Shown on the homepage offers section." />
            </div>
            <div>
              <label className="label" htmlFor="of-badge">Badge</label>
              <input id="of-badge" className="input" value={draft.badge} onChange={(e) => set("badge", e.target.value)} maxLength={30} placeholder="e.g. New, Limited time, 20% off" />
            </div>
            <div>
              <label className="label" htmlFor="of-sort">Sort order</label>
              <input id="of-sort" className="input" type="number" value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="of-start">Starts</label>
              <input id="of-start" className="input" type="date" value={draft.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
              <p className="hint">Leave empty to start immediately.</p>
            </div>
            <div>
              <label className="label" htmlFor="of-end">Ends</label>
              <input id="of-end" className="input" type="date" value={draft.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
              <p className="hint">Leave empty to run indefinitely.</p>
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-forest-700" />
              Active — show on the website during the selected dates
            </label>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-md" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {draft.id ? "Save offer" : "Create offer"}
            </button>
            <button type="button" className="btn btn-soft btn-md" onClick={() => setDraft(null)} disabled={pending}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {rowError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800" role="alert">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          {rowError}
        </div>
      )}

      <div className="card overflow-hidden">
        {offers.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-muted">No offers yet. Create your first special offer to show it on the homepage.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {offers.map((o) => {
              const st = STATUS_STYLE[o.status];
              return (
                <li key={o.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-cream-100">
                      {o.image ? <img src={o.image} alt="" className="h-full w-full object-cover" /> : null}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-forest-950">
                        {o.title}
                        {o.badge && <span className="ml-2 rounded-full bg-cream-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">{o.badge}</span>}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        #{o.sortOrder} · {o.startsAt ? `from ${o.startsAt}` : "no start"} · {o.endsAt ? `until ${o.endsAt}` : "no end"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn("badge border", st.cls)}>{st.label}</span>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      disabled={pending}
                      onClick={() => act(() => setOfferActive(o.id, !o.isActive))}
                    >
                      {o.isActive ? "Hide" : "Activate"}
                    </button>
                    <button type="button" className="btn btn-soft btn-sm" disabled={pending} onClick={() => openEdit(o)}>
                      <Pencil size={13} />
                      Edit
                    </button>
                    {confirmId === o.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => act(() => deleteOffer(o.id))}>
                          Confirm delete
                        </button>
                        <button type="button" className="btn btn-soft btn-sm" disabled={pending} onClick={() => setConfirmId(null)}>
                          No
                        </button>
                      </span>
                    ) : (
                      <button type="button" className="btn btn-ghost btn-sm text-rose-700" disabled={pending} onClick={() => setConfirmId(o.id)} aria-label={`Delete ${o.title}`}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
