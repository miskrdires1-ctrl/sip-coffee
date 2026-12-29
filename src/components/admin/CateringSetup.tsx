"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  deleteEventType,
  deletePackage,
  deleteService,
  saveEventType,
  savePackage,
  saveService,
  setEventTypeActive,
  setPackageFlag,
  setServiceActive,
} from "@/app/admin/(dash)/catering/setup/actions";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { cn } from "@/lib/utils";

type Pricing = "PER_PERSON" | "FLAT" | "CUSTOM";

const PRICING_LABELS: Record<Pricing, string> = {
  PER_PERSON: "Per person",
  FLAT: "Flat price",
  CUSTOM: "Custom quote",
};

function ErrBox({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800" role="alert">
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      {error}
    </div>
  );
}

function StatusChip({ active, onClick, pending }: { active: boolean; onClick: () => void; pending: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-60",
        active ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-stone-300 bg-stone-100 text-stone-600",
      )}
    >
      {active ? "Active" : "Hidden"}
    </button>
  );
}

function ConfirmButtons({ onConfirm, onCancel, pending }: { onConfirm: () => void; onCancel: () => void; pending: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" className="btn btn-danger btn-sm" onClick={onConfirm} disabled={pending}>
        Confirm delete
      </button>
      <button type="button" className="btn btn-soft btn-sm" onClick={onCancel} disabled={pending}>
        No
      </button>
    </span>
  );
}

// ─────────────────────────── Event types ───────────────────────────

export type EventTypeRow = {
  id: string;
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  requestCount: number;
};

type EventTypeDraft = {
  id?: string;
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  image: string | null;
  isActive: boolean;
  sortOrder: string;
};

export function EventTypesManager({ eventTypes }: { eventTypes: EventTypeRow[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<EventTypeDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof EventTypeDraft>(k: K, v: EventTypeDraft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    if (draft.name.trim().length < 2) return setError("Event type name is required.");
    startTransition(async () => {
      const res = await saveEventType({
        id: draft.id ?? null,
        name: draft.name,
        nameAm: draft.nameAm,
        description: draft.description,
        descriptionAm: draft.descriptionAm,
        image: draft.image,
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
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setError(null);
            setDraft({ name: "", nameAm: "", description: "", descriptionAm: "", image: null, isActive: true, sortOrder: String((eventTypes.at(-1)?.sortOrder ?? 0) + 1) });
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <Plus size={15} />
          Add event type
        </button>
      </div>

      {draft && (
        <form onSubmit={submit} className="card border-forest-200 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-forest-950">{draft.id ? `Edit “${draft.name}”` : "New event type"}</h2>
            <button type="button" className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-100" onClick={() => setDraft(null)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <div className="space-y-3">
            <ErrBox error={error} />
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="et-name">Name (English) *</label>
              <input id="et-name" className="input" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} required />
            </div>
            <div>
              <label className="label" htmlFor="et-nameAm">Name (Amharic)</label>
              <input id="et-nameAm" className="input" lang="am" value={draft.nameAm} onChange={(e) => set("nameAm", e.target.value)} maxLength={100} />
            </div>
            <div>
              <label className="label" htmlFor="et-desc">Description (English)</label>
              <textarea id="et-desc" className="input min-h-20" value={draft.description} onChange={(e) => set("description", e.target.value)} maxLength={400} />
            </div>
            <div>
              <label className="label" htmlFor="et-descAm">Description (Amharic)</label>
              <textarea id="et-descAm" className="input min-h-20" lang="am" value={draft.descriptionAm} onChange={(e) => set("descriptionAm", e.target.value)} maxLength={500} />
            </div>
            <div className="sm:col-span-2">
              <ImageUpload value={draft.image} onChange={(url) => set("image", url)} label="Event photo" hint="Shown on the catering landing page and booking wizard." />
            </div>
            <div>
              <label className="label" htmlFor="et-sort">Sort order</label>
              <input id="et-sort" className="input" type="number" value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            </div>
            <label className="flex items-end gap-2 pb-2.5 text-sm">
              <input type="checkbox" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-forest-700" />
              Active — offered in the booking form
            </label>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-md" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {draft.id ? "Save event type" : "Create event type"}
            </button>
            <button type="button" className="btn btn-soft btn-md" onClick={() => setDraft(null)} disabled={pending}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <ErrBox error={rowError} />

      <div className="card overflow-hidden">
        {eventTypes.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-muted">No event types yet.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {eventTypes.map((t) => (
              <li key={t.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line bg-cream-100">
                    {t.image ? <img src={t.image} alt="" className="h-full w-full object-cover" /> : null}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-forest-950">
                      {t.name} <span className="font-normal text-ink-muted">/ {t.nameAm}</span>
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      #{t.sortOrder} · {t.requestCount} request{t.requestCount === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusChip active={t.isActive} pending={pending} onClick={() => act(() => setEventTypeActive(t.id, !t.isActive))} />
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    disabled={pending}
                    onClick={() => {
                      setError(null);
                      setDraft({
                        id: t.id,
                        name: t.name,
                        nameAm: t.nameAm,
                        description: t.description,
                        descriptionAm: t.descriptionAm,
                        image: t.image,
                        isActive: t.isActive,
                        sortOrder: String(t.sortOrder),
                      });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    <Pencil size={13} />
                    Edit
                  </button>
                  {confirmId === t.id ? (
                    <ConfirmButtons pending={pending} onConfirm={() => act(() => deleteEventType(t.id))} onCancel={() => setConfirmId(null)} />
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm text-rose-700" disabled={pending} onClick={() => setConfirmId(t.id)} aria-label={`Delete ${t.name}`}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────── Packages ───────────────────────────

export type PackageItemRow = { label: string; labelAm: string; quantity: number; isBeverage: boolean };

export type PackageRow = {
  id: string;
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  pricing: Pricing;
  price: number | null;
  minGuests: number | null;
  maxGuests: number | null;
  features: string[];
  featuresAm: string[];
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: number;
  requestCount: number;
  items: PackageItemRow[];
};

type ItemDraft = { key: string; label: string; labelAm: string; quantity: string; isBeverage: boolean };

type PackageDraft = {
  id?: string;
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  pricing: Pricing;
  price: string;
  minGuests: string;
  maxGuests: string;
  features: string;
  featuresAm: string;
  isActive: boolean;
  isFeatured: boolean;
  sortOrder: string;
  items: ItemDraft[];
};

let itemSeq = 0;
const itemKey = () => `pi-${Date.now()}-${itemSeq++}`;
const toLines = (arr: string[]) => arr.join("\n");
const fromLines = (text: string) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const optNum = (s: string) => (s.trim() === "" ? null : Number(s));

export function PackagesManager({ packages }: { packages: PackageRow[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<PackageDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof PackageDraft>(k: K, v: PackageDraft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const setItem = (key: string, patch: Partial<ItemDraft>) =>
    setDraft((d) => (d ? { ...d, items: d.items.map((it) => (it.key === key ? { ...it, ...patch } : it)) } : d));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    if (draft.name.trim().length < 2) return setError("Package name is required.");
    if (!draft.description.trim()) return setError("Description is required.");
    const price = optNum(draft.price);
    if (draft.pricing !== "CUSTOM" && (price == null || Number.isNaN(price) || price <= 0)) return setError("Set a price for per-person or flat-priced packages, or choose “Custom quote”.");
    const minGuests = optNum(draft.minGuests);
    const maxGuests = optNum(draft.maxGuests);
    if (minGuests != null && (Number.isNaN(minGuests) || minGuests < 1)) return setError("Minimum guests must be 1 or more.");
    if (maxGuests != null && (Number.isNaN(maxGuests) || maxGuests < 1)) return setError("Maximum guests must be 1 or more.");
    if (minGuests != null && maxGuests != null && minGuests > maxGuests) return setError("Minimum guests cannot be greater than maximum guests.");
    for (const it of draft.items) {
      if (!it.label.trim()) return setError("Every package item needs a name (or remove the empty row).");
      if (Number(it.quantity) < 1) return setError(`Quantity for “${it.label}” must be at least 1.`);
    }
    startTransition(async () => {
      const res = await savePackage({
        id: draft.id ?? null,
        name: draft.name,
        nameAm: draft.nameAm,
        description: draft.description,
        descriptionAm: draft.descriptionAm,
        pricing: draft.pricing,
        price: draft.pricing === "CUSTOM" ? null : price,
        minGuests,
        maxGuests,
        features: fromLines(draft.features),
        featuresAm: fromLines(draft.featuresAm),
        isActive: draft.isActive,
        isFeatured: draft.isFeatured,
        sortOrder: Number(draft.sortOrder) || 0,
        items: draft.items.map((it) => ({ label: it.label, labelAm: it.labelAm, quantity: Number(it.quantity) || 1, isBeverage: it.isBeverage })),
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
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setError(null);
            setDraft({
              name: "",
              nameAm: "",
              description: "",
              descriptionAm: "",
              pricing: "CUSTOM",
              price: "",
              minGuests: "",
              maxGuests: "",
              features: "",
              featuresAm: "",
              isActive: true,
              isFeatured: false,
              sortOrder: String((packages.at(-1)?.sortOrder ?? 0) + 1),
              items: [],
            });
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <Plus size={15} />
          Add package
        </button>
      </div>

      {draft && (
        <form onSubmit={submit} className="card border-forest-200 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-forest-950">{draft.id ? `Edit “${draft.name}”` : "New package"}</h2>
            <button type="button" className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-100" onClick={() => setDraft(null)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <div className="space-y-3">
            <ErrBox error={error} />
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pk-name">Name (English) *</label>
              <input id="pk-name" className="input" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} required />
            </div>
            <div>
              <label className="label" htmlFor="pk-nameAm">Name (Amharic)</label>
              <input id="pk-nameAm" className="input" lang="am" value={draft.nameAm} onChange={(e) => set("nameAm", e.target.value)} maxLength={100} />
            </div>
            <div>
              <label className="label" htmlFor="pk-desc">Description (English) *</label>
              <textarea id="pk-desc" className="input min-h-20" value={draft.description} onChange={(e) => set("description", e.target.value)} maxLength={800} required />
            </div>
            <div>
              <label className="label" htmlFor="pk-descAm">Description (Amharic)</label>
              <textarea id="pk-descAm" className="input min-h-20" lang="am" value={draft.descriptionAm} onChange={(e) => set("descriptionAm", e.target.value)} maxLength={1000} />
            </div>
            <div>
              <label className="label" htmlFor="pk-pricing">Pricing model *</label>
              <select id="pk-pricing" className="input" value={draft.pricing} onChange={(e) => set("pricing", e.target.value as Pricing)}>
                <option value="CUSTOM">Custom quote — priced per event by staff</option>
                <option value="PER_PERSON">Per person — price × guests</option>
                <option value="FLAT">Flat price — fixed starting price</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pk-price">Price (ETB) {draft.pricing !== "CUSTOM" ? "*" : "— not used"}</label>
              <input
                id="pk-price"
                className="input"
                type="number"
                min="0"
                step="0.01"
                value={draft.price}
                onChange={(e) => set("price", e.target.value)}
                disabled={draft.pricing === "CUSTOM"}
                placeholder={draft.pricing === "PER_PERSON" ? "Price per guest" : "Flat price"}
              />
            </div>
            <div>
              <label className="label" htmlFor="pk-min">Minimum guests</label>
              <input id="pk-min" className="input" type="number" min="1" step="1" value={draft.minGuests} onChange={(e) => set("minGuests", e.target.value)} placeholder="No minimum" />
            </div>
            <div>
              <label className="label" htmlFor="pk-max">Maximum guests</label>
              <input id="pk-max" className="input" type="number" min="1" step="1" value={draft.maxGuests} onChange={(e) => set("maxGuests", e.target.value)} placeholder="No maximum" />
            </div>
            <div>
              <label className="label" htmlFor="pk-feat">Features — one per line (English)</label>
              <textarea id="pk-feat" className="input min-h-24" value={draft.features} onChange={(e) => set("features", e.target.value)} placeholder={"Staffed service\nBuffet styling\nBeverage station"} />
            </div>
            <div>
              <label className="label" htmlFor="pk-featAm">Features — one per line (Amharic)</label>
              <textarea id="pk-featAm" className="input min-h-24" lang="am" value={draft.featuresAm} onChange={(e) => set("featuresAm", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-ink">Included items</span>
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => setDraft((d) => (d ? { ...d, items: [...d.items, { key: itemKey(), label: "", labelAm: "", quantity: "1", isBeverage: false }] } : d))}
                >
                  <Plus size={14} />
                  Add item
                </button>
              </div>
              {draft.items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line bg-cream-50 px-4 py-4 text-center text-sm text-ink-muted">No items listed for this package yet.</p>
              ) : (
                <div className="space-y-2">
                  {draft.items.map((it) => (
                    <div key={it.key} className="grid gap-2 rounded-xl border border-line bg-cream-50/60 p-2.5 sm:grid-cols-[1fr_1fr_76px_auto_auto] sm:items-center">
                      <input className="input py-1.5 text-sm" value={it.label} onChange={(e) => setItem(it.key, { label: e.target.value })} placeholder="Item name (English)" aria-label="Item name (English)" maxLength={120} />
                      <input className="input py-1.5 text-sm" lang="am" value={it.labelAm} onChange={(e) => setItem(it.key, { labelAm: e.target.value })} placeholder="In Amharic" aria-label="Item name (Amharic)" maxLength={150} />
                      <input className="input py-1.5 text-sm" type="number" min="1" step="1" value={it.quantity} onChange={(e) => setItem(it.key, { quantity: e.target.value })} aria-label="Quantity" />
                      <label className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
                        <input type="checkbox" checked={it.isBeverage} onChange={(e) => setItem(it.key, { isBeverage: e.target.checked })} className="h-4 w-4 accent-forest-700" />
                        Beverage
                      </label>
                      <button type="button" className="btn btn-ghost btn-sm justify-self-end text-rose-700" onClick={() => setDraft((d) => (d ? { ...d, items: d.items.filter((x) => x.key !== it.key) } : d))} aria-label="Remove item">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="label" htmlFor="pk-sort">Sort order</label>
              <input id="pk-sort" className="input" type="number" value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            </div>
            <div className="flex flex-col justify-end gap-2 pb-1 text-sm">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-forest-700" />
                Active — shown on the website
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={draft.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} className="h-4 w-4 accent-forest-700" />
                Featured — highlight as “Most popular”
              </label>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-md" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {draft.id ? "Save package" : "Create package"}
            </button>
            <button type="button" className="btn btn-soft btn-md" onClick={() => setDraft(null)} disabled={pending}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <ErrBox error={rowError} />

      <div className="card overflow-hidden">
        {packages.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-muted">No packages yet.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {packages.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-forest-950">
                    {p.name} <span className="font-normal text-ink-muted">/ {p.nameAm}</span>
                    {p.isFeatured && <span className="ml-2 rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gold-700">Featured</span>}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {PRICING_LABELS[p.pricing]}
                    {p.price != null ? ` · ${p.price} ETB${p.pricing === "PER_PERSON" ? " / guest" : ""}` : ""}
                    {p.minGuests != null || p.maxGuests != null ? ` · ${p.minGuests ?? "any"}–${p.maxGuests ?? "any"} guests` : ""}
                    {` · ${p.items.length} item${p.items.length === 1 ? "" : "s"} · ${p.features.length} feature${p.features.length === 1 ? "" : "s"} · #${p.sortOrder} · ${p.requestCount} request${p.requestCount === 1 ? "" : "s"}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusChip active={p.isActive} pending={pending} onClick={() => act(() => setPackageFlag(p.id, "isActive", !p.isActive))} />
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => act(() => setPackageFlag(p.id, "isFeatured", !p.isFeatured))}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-60",
                      p.isFeatured ? "border-gold-400 bg-gold-100 text-gold-700" : "border-line bg-white text-ink-muted hover:text-ink-soft",
                    )}
                  >
                    Featured
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    disabled={pending}
                    onClick={() => {
                      setError(null);
                      setDraft({
                        id: p.id,
                        name: p.name,
                        nameAm: p.nameAm,
                        description: p.description,
                        descriptionAm: p.descriptionAm,
                        pricing: p.pricing,
                        price: p.price != null ? String(p.price) : "",
                        minGuests: p.minGuests != null ? String(p.minGuests) : "",
                        maxGuests: p.maxGuests != null ? String(p.maxGuests) : "",
                        features: toLines(p.features),
                        featuresAm: toLines(p.featuresAm),
                        isActive: p.isActive,
                        isFeatured: p.isFeatured,
                        sortOrder: String(p.sortOrder),
                        items: p.items.map((it) => ({ key: itemKey(), label: it.label, labelAm: it.labelAm, quantity: String(it.quantity), isBeverage: it.isBeverage })),
                      });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    <Pencil size={13} />
                    Edit
                  </button>
                  {confirmId === p.id ? (
                    <ConfirmButtons pending={pending} onConfirm={() => act(() => deletePackage(p.id))} onCancel={() => setConfirmId(null)} />
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm text-rose-700" disabled={pending} onClick={() => setConfirmId(p.id)} aria-label={`Delete ${p.name}`}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────── Services ───────────────────────────

export type ServiceRow = {
  id: string;
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  price: number;
  unit: "FLAT" | "PER_GUEST";
  isActive: boolean;
  sortOrder: number;
};

type ServiceDraft = {
  id?: string;
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  price: string;
  unit: "FLAT" | "PER_GUEST";
  isActive: boolean;
  sortOrder: string;
};

export function ServicesManager({ services }: { services: ServiceRow[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<ServiceDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof ServiceDraft>(k: K, v: ServiceDraft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    const price = Number(draft.price);
    if (draft.name.trim().length < 2) return setError("Service name is required.");
    if (draft.price.trim() === "" || Number.isNaN(price) || price < 0) return setError("Enter a valid price (0 for included services).");
    startTransition(async () => {
      const res = await saveService({
        id: draft.id ?? null,
        name: draft.name,
        nameAm: draft.nameAm,
        description: draft.description,
        descriptionAm: draft.descriptionAm,
        price,
        unit: draft.unit,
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
    <div className="space-y-5">
      <div className="flex justify-end">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setError(null);
            setDraft({ name: "", nameAm: "", description: "", descriptionAm: "", price: "0", unit: "FLAT", isActive: true, sortOrder: String((services.at(-1)?.sortOrder ?? 0) + 1) });
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <Plus size={15} />
          Add service
        </button>
      </div>

      {draft && (
        <form onSubmit={submit} className="card border-forest-200 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-forest-950">{draft.id ? `Edit “${draft.name}”` : "New service"}</h2>
            <button type="button" className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-100" onClick={() => setDraft(null)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          <div className="space-y-3">
            <ErrBox error={error} />
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label" htmlFor="sv-name">Name (English) *</label>
              <input id="sv-name" className="input" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={100} required />
            </div>
            <div>
              <label className="label" htmlFor="sv-nameAm">Name (Amharic)</label>
              <input id="sv-nameAm" className="input" lang="am" value={draft.nameAm} onChange={(e) => set("nameAm", e.target.value)} maxLength={120} />
            </div>
            <div>
              <label className="label" htmlFor="sv-unit">Pricing unit</label>
              <select id="sv-unit" className="input" value={draft.unit} onChange={(e) => set("unit", e.target.value as "FLAT" | "PER_GUEST")}>
                <option value="FLAT">Flat fee per booking</option>
                <option value="PER_GUEST">Price per guest</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="sv-price">Price (ETB) *</label>
              <input id="sv-price" className="input" type="number" min="0" step="0.01" value={draft.price} onChange={(e) => set("price", e.target.value)} required />
              <p className="hint">Use 0 for services priced on the quotation.</p>
            </div>
            <div>
              <label className="label" htmlFor="sv-sort">Sort order</label>
              <input id="sv-sort" className="input" type="number" value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            </div>
            <label className="flex items-end gap-2 pb-2.5 text-sm">
              <input type="checkbox" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-forest-700" />
              Active — offered in the booking wizard
            </label>
            <div>
              <label className="label" htmlFor="sv-desc">Description (English)</label>
              <textarea id="sv-desc" className="input min-h-16" value={draft.description} onChange={(e) => set("description", e.target.value)} maxLength={400} />
            </div>
            <div>
              <label className="label" htmlFor="sv-descAm">Description (Amharic)</label>
              <textarea id="sv-descAm" className="input min-h-16" lang="am" value={draft.descriptionAm} onChange={(e) => set("descriptionAm", e.target.value)} maxLength={500} />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-md" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {draft.id ? "Save service" : "Create service"}
            </button>
            <button type="button" className="btn btn-soft btn-md" onClick={() => setDraft(null)} disabled={pending}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <ErrBox error={rowError} />

      <div className="card overflow-hidden">
        {services.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-muted">No additional services yet.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {services.map((s) => (
              <li key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-forest-950">
                    {s.name} <span className="font-normal text-ink-muted">/ {s.nameAm}</span>
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {s.price > 0 ? `${s.price} ETB ${s.unit === "PER_GUEST" ? "per guest" : "flat"}` : "Priced on quotation"} · #{s.sortOrder}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusChip active={s.isActive} pending={pending} onClick={() => act(() => setServiceActive(s.id, !s.isActive))} />
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    disabled={pending}
                    onClick={() => {
                      setError(null);
                      setDraft({
                        id: s.id,
                        name: s.name,
                        nameAm: s.nameAm,
                        description: s.description,
                        descriptionAm: s.descriptionAm,
                        price: String(s.price),
                        unit: s.unit,
                        isActive: s.isActive,
                        sortOrder: String(s.sortOrder),
                      });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    <Pencil size={13} />
                    Edit
                  </button>
                  {confirmId === s.id ? (
                    <ConfirmButtons pending={pending} onConfirm={() => act(() => deleteService(s.id))} onCancel={() => setConfirmId(null)} />
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm text-rose-700" disabled={pending} onClick={() => setConfirmId(s.id)} aria-label={`Delete ${s.name}`}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
