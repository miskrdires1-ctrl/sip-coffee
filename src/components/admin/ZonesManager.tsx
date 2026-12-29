"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { deleteZone, saveZone, setZoneActive } from "@/app/admin/(dash)/settings/actions";
import { cn } from "@/lib/utils";

export type ZoneRow = {
  id: string;
  name: string;
  nameAm: string;
  fee: number;
  etaMinutes: number;
  isActive: boolean;
  sortOrder: number;
  orderCount: number;
};

type Draft = { id?: string; name: string; nameAm: string; fee: string; eta: string; isActive: boolean; sortOrder: string };

export function ZonesManager({ zones }: { zones: ZoneRow[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    if (draft.name.trim().length < 2) return setError("Zone name is required.");
    const fee = Number(draft.fee);
    if (draft.fee.trim() === "" || Number.isNaN(fee) || fee < 0) return setError("Enter a valid delivery fee (0 for free).");
    const eta = Number(draft.eta);
    if (draft.eta.trim() === "" || !Number.isInteger(eta) || eta < 1 || eta > 600) return setError("Delivery time must be a whole number of minutes between 1 and 600.");
    startTransition(async () => {
      const res = await saveZone({
        id: draft.id ?? null,
        name: draft.name,
        nameAm: draft.nameAm,
        fee,
        etaMinutes: eta,
        isActive: draft.isActive,
        sortOrder: Number(draft.sortOrder) || 0,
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
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setError(null);
            setDraft({ name: "", nameAm: "", fee: "0", eta: "45", isActive: true, sortOrder: String((zones.at(-1)?.sortOrder ?? 0) + 1) });
          }}
        >
          <Plus size={15} />
          Add delivery zone
        </button>
      </div>

      {draft && (
        <form onSubmit={submit} className="rounded-2xl border border-forest-200 bg-cream-50/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-forest-950">{draft.id ? `Edit “${draft.name}”` : "New delivery zone"}</h3>
            <button type="button" className="rounded-lg p-1 text-ink-muted hover:bg-cream-200" onClick={() => setDraft(null)} aria-label="Close zone form">
              <X size={16} />
            </button>
          </div>
          {error && (
            <p className="err mb-3 flex items-center gap-1.5" role="alert">
              <AlertCircle size={14} /> {error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="label" htmlFor="z-name">
                Zone name (English) *
              </label>
              <input id="z-name" className="input py-1.5 text-sm" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} required placeholder="e.g. Bole" />
            </div>
            <div>
              <label className="label" htmlFor="z-nameAm">
                Zone name (Amharic)
              </label>
              <input id="z-nameAm" className="input py-1.5 text-sm" lang="am" value={draft.nameAm} onChange={(e) => set("nameAm", e.target.value)} maxLength={100} />
            </div>
            <div>
              <label className="label" htmlFor="z-fee">
                Delivery fee (ETB) *
              </label>
              <input id="z-fee" className="input py-1.5 text-sm" type="number" min="0" step="0.01" value={draft.fee} onChange={(e) => set("fee", e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="z-eta">
                Delivery time (minutes) *
              </label>
              <input id="z-eta" className="input py-1.5 text-sm" type="number" min="1" max="600" step="1" value={draft.eta} onChange={(e) => set("eta", e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="z-sort">
                Sort order
              </label>
              <input id="z-sort" className="input py-1.5 text-sm" type="number" value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-forest-700" />
              Active — selectable at checkout
            </label>
            <div className="ml-auto flex gap-2">
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setDraft(null)} disabled={pending}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
                {pending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                {draft.id ? "Save zone" : "Add zone"}
              </button>
            </div>
          </div>
        </form>
      )}

      {rowError && (
        <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800" role="alert">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          {rowError}
        </p>
      )}

      {zones.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-cream-50 px-4 py-6 text-center text-sm text-ink-muted">
          No zones yet. With no zones, delivery uses the default fee from the Ordering &amp; delivery section above.
        </p>
      ) : (
        <ul className="divide-y divide-line-soft rounded-xl border border-line">
          {zones.map((z) => (
            <li key={z.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-forest-950">
                  {z.name} {z.nameAm && <span className="font-normal text-ink-muted">/ {z.nameAm}</span>}
                </p>
                <p className="text-xs text-ink-muted">
                  {z.fee > 0 ? `${z.fee} ETB delivery` : "Free delivery"} · {z.etaMinutes} min · #{z.sortOrder} · {z.orderCount} order{z.orderCount === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => act(() => setZoneActive(z.id, !z.isActive))}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-60",
                    z.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-stone-300 bg-stone-100 text-stone-600",
                  )}
                >
                  {z.isActive ? "Active" : "Hidden"}
                </button>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  disabled={pending}
                  onClick={() => {
                    setError(null);
                    setDraft({ id: z.id, name: z.name, nameAm: z.nameAm, fee: String(z.fee), eta: String(z.etaMinutes), isActive: z.isActive, sortOrder: String(z.sortOrder) });
                  }}
                >
                  <Pencil size={13} />
                  Edit
                </button>
                {confirmId === z.id ? (
                  <span className="inline-flex items-center gap-1">
                    <button type="button" className="btn btn-danger btn-sm" disabled={pending} onClick={() => act(() => deleteZone(z.id))}>
                      Confirm delete
                    </button>
                    <button type="button" className="btn btn-soft btn-sm" disabled={pending} onClick={() => setConfirmId(null)}>
                      No
                    </button>
                  </span>
                ) : (
                  <button type="button" className="btn btn-ghost btn-sm text-rose-700" disabled={pending} onClick={() => setConfirmId(z.id)} aria-label={`Delete ${z.name}`}>
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
