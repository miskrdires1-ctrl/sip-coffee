"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  deleteAddOn,
  deleteCategory,
  saveAddOn,
  saveCategory,
  setAddOnActive,
  setCategoryActive,
} from "@/app/admin/(dash)/menu/actions";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { cn } from "@/lib/utils";

export type CategoryRow = {
  id: string;
  name: string;
  nameAm: string;
  slug: string;
  description: string;
  descriptionAm: string;
  image: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
};

type CategoryDraft = {
  id?: string;
  name: string;
  nameAm: string;
  slug: string;
  description: string;
  descriptionAm: string;
  image: string | null;
  sortOrder: string;
  isActive: boolean;
};

const emptyCategory: CategoryDraft = {
  name: "",
  nameAm: "",
  slug: "",
  description: "",
  descriptionAm: "",
  image: null,
  sortOrder: "0",
  isActive: true,
};

export function CategoriesManager({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<CategoryDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof CategoryDraft>(key: K, value: CategoryDraft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d));

  function openEdit(c: CategoryRow) {
    setError(null);
    setDraft({
      id: c.id,
      name: c.name,
      nameAm: c.nameAm,
      slug: c.slug,
      description: c.description,
      descriptionAm: c.descriptionAm,
      image: c.image,
      sortOrder: String(c.sortOrder),
      isActive: c.isActive,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    if (draft.name.trim().length < 2) return setError("Category name must be at least 2 characters.");
    startTransition(async () => {
      const res = await saveCategory({
        id: draft.id ?? null,
        name: draft.name,
        nameAm: draft.nameAm,
        slug: draft.slug,
        description: draft.description,
        descriptionAm: draft.descriptionAm,
        image: draft.image,
        sortOrder: Number(draft.sortOrder) || 0,
        isActive: draft.isActive,
      });
      if (res.ok) {
        setDraft(null);
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  function toggleActive(c: CategoryRow) {
    setRowError(null);
    startTransition(async () => {
      const res = await setCategoryActive(c.id, !c.isActive);
      if (!res.ok) setRowError(res.error);
      router.refresh();
    });
  }

  function remove(id: string) {
    setRowError(null);
    startTransition(async () => {
      const res = await deleteCategory(id);
      if (!res.ok) setRowError(res.error);
      setConfirmId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => { setError(null); setDraft({ ...emptyCategory, sortOrder: String((categories.at(-1)?.sortOrder ?? 0) + 1) }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
          <Plus size={15} />
          Add category
        </button>
      </div>

      {draft && (
        <form onSubmit={submit} className="card border-forest-200 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-forest-950">{draft.id ? `Edit “${draft.name}”` : "New category"}</h2>
            <button type="button" className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-100" onClick={() => setDraft(null)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800" role="alert">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="cat-name">Name (English) *</label>
              <input id="cat-name" className="input" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} required />
            </div>
            <div>
              <label className="label" htmlFor="cat-nameAm">Name (Amharic)</label>
              <input id="cat-nameAm" className="input" lang="am" value={draft.nameAm} onChange={(e) => set("nameAm", e.target.value)} maxLength={100} />
            </div>
            <div>
              <label className="label" htmlFor="cat-slug">URL slug</label>
              <input id="cat-slug" className="input" value={draft.slug} onChange={(e) => set("slug", e.target.value)} maxLength={80} placeholder="auto-generated from name" />
            </div>
            <div>
              <label className="label" htmlFor="cat-sort">Sort order</label>
              <input id="cat-sort" className="input" type="number" step="1" value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="cat-desc">Short description (English)</label>
              <input id="cat-desc" className="input" value={draft.description} onChange={(e) => set("description", e.target.value)} maxLength={400} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="cat-descAm">Short description (Amharic)</label>
              <input id="cat-descAm" className="input" lang="am" value={draft.descriptionAm} onChange={(e) => set("descriptionAm", e.target.value)} maxLength={500} />
            </div>
            <div className="sm:col-span-2">
              <ImageUpload value={draft.image} onChange={(url) => set("image", url)} label="Category photo" hint="Shown on the home page category cards and menu header." />
            </div>
            <label className="inline-flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-forest-700" />
              Active — visible on the website
            </label>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-md" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {draft.id ? "Save category" : "Create category"}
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
        {categories.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-muted">No categories yet. Add your first one.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {categories.map((c) => (
              <li key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line bg-cream-100">
                    {c.image ? <img src={c.image} alt="" className="h-full w-full object-cover" /> : null}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-forest-950">
                      {c.name} <span className="font-normal text-ink-muted">/ {c.nameAm}</span>
                    </p>
                    <p className="truncate text-xs text-ink-muted">
                      #{c.sortOrder} · {c.productCount} product{c.productCount === 1 ? "" : "s"} · /{c.slug}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleActive(c)}
                    disabled={pending}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                      c.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-stone-300 bg-stone-100 text-stone-600",
                    )}
                  >
                    <Check size={12} className={c.isActive ? "" : "hidden"} />
                    {c.isActive ? "Active" : "Hidden"}
                  </button>
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => openEdit(c)} disabled={pending}>
                    <Pencil size={13} />
                    Edit
                  </button>
                  {confirmId === c.id ? (
                    <span className="inline-flex items-center gap-1">
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(c.id)} disabled={pending}>
                        Confirm delete
                      </button>
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => setConfirmId(null)} disabled={pending}>
                        No
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm text-rose-700" onClick={() => setConfirmId(c.id)} disabled={pending} aria-label={`Delete ${c.name}`}>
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

// ─────────────────────────── Add-ons ───────────────────────────

export type AddOnRow = { id: string; name: string; nameAm: string; price: number; isActive: boolean; sortOrder: number; usage: number };
type AddOnDraft = { id?: string; name: string; nameAm: string; price: string; sortOrder: string; isActive: boolean };

export function AddOnsManager({ addOns }: { addOns: AddOnRow[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<AddOnDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof AddOnDraft>(key: K, value: AddOnDraft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    const price = Number(draft.price);
    if (draft.name.trim().length < 2) return setError("Add-on name must be at least 2 characters.");
    if (draft.price.trim() === "" || Number.isNaN(price) || price < 0) return setError("Enter a valid price (0 or more).");
    startTransition(async () => {
      const res = await saveAddOn({
        id: draft.id ?? null,
        name: draft.name,
        nameAm: draft.nameAm,
        price,
        isActive: draft.isActive,
        sortOrder: Number(draft.sortOrder) || 0,
      });
      if (res.ok) {
        setDraft(null);
        router.refresh();
      } else {
        setError(res.error);
      }
    });
  }

  function toggle(a: AddOnRow) {
    setRowError(null);
    startTransition(async () => {
      const res = await setAddOnActive(a.id, !a.isActive);
      if (!res.ok) setRowError(res.error);
      router.refresh();
    });
  }

  function remove(id: string) {
    setRowError(null);
    startTransition(async () => {
      const res = await deleteAddOn(id);
      if (!res.ok) setRowError(res.error);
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
            setDraft({ name: "", nameAm: "", price: "0", sortOrder: String((addOns.at(-1)?.sortOrder ?? 0) + 1), isActive: true });
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <Plus size={15} />
          Add add-on
        </button>
      </div>

      {draft && (
        <form onSubmit={submit} className="card border-forest-200 p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-forest-950">{draft.id ? `Edit “${draft.name}”` : "New add-on"}</h2>
            <button type="button" className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-100" onClick={() => setDraft(null)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800" role="alert">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {error}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="label" htmlFor="ao-name">Name (English) *</label>
              <input id="ao-name" className="input" value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={80} required />
            </div>
            <div>
              <label className="label" htmlFor="ao-nameAm">Name (Amharic)</label>
              <input id="ao-nameAm" className="input" lang="am" value={draft.nameAm} onChange={(e) => set("nameAm", e.target.value)} maxLength={100} />
            </div>
            <div>
              <label className="label" htmlFor="ao-price">Price (ETB) *</label>
              <input id="ao-price" className="input" type="number" min="0" step="0.01" value={draft.price} onChange={(e) => set("price", e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="ao-sort">Sort order</label>
              <input id="ao-sort" className="input" type="number" step="1" value={draft.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            </div>
          </div>
          <label className="mt-3 inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} className="h-4 w-4 accent-forest-700" />
            Active — offered on products
          </label>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-md" disabled={pending}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {draft.id ? "Save add-on" : "Create add-on"}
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
        {addOns.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-muted">No add-ons yet. Add extras like extra cheese or oat milk.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {addOns.map((a) => (
              <li key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-forest-950">
                    {a.name} <span className="font-normal text-ink-muted">/ {a.nameAm}</span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    +{a.price} ETB · used on {a.usage} product{a.usage === 1 ? "" : "s"} · #{a.sortOrder}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggle(a)}
                    disabled={pending}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition",
                      a.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-stone-300 bg-stone-100 text-stone-600",
                    )}
                  >
                    {a.isActive ? "Active" : "Inactive"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => {
                      setError(null);
                      setDraft({ id: a.id, name: a.name, nameAm: a.nameAm, price: String(a.price), sortOrder: String(a.sortOrder), isActive: a.isActive });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    disabled={pending}
                  >
                    <Pencil size={13} />
                    Edit
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm text-rose-700" onClick={() => remove(a.id)} disabled={pending} aria-label={`Delete ${a.name}`}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
