"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { deleteProduct, saveProduct } from "@/app/admin/(dash)/menu/actions";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { cn } from "@/lib/utils";

export type ProductVariantRow = {
  key: string;
  id?: string;
  name: string;
  nameAm: string;
  priceDelta: string;
  isDefault: boolean;
  isAvailable: boolean;
};

export type ProductFormValues = {
  id?: string;
  slug?: string;
  categoryId: string;
  name: string;
  nameAm: string;
  description: string;
  descriptionAm: string;
  basePrice: string;
  image: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  isPopular: boolean;
  sortOrder: string;
  prepMinutes: string;
  variants: ProductVariantRow[];
  addOnIds: string[];
};

type CategoryOption = { id: string; name: string; isActive: boolean };
type AddOnOption = { id: string; name: string; nameAm: string; price: number; isActive: boolean };

let variantSeq = 0;
const nextKey = () => `v-${Date.now()}-${variantSeq++}`;

export function ProductForm({
  initial,
  categories,
  addOns,
}: {
  initial: ProductFormValues;
  categories: CategoryOption[];
  addOns: AddOnOption[];
}) {
  const router = useRouter();
  const [v, setV] = useState<ProductFormValues>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) => setV((s) => ({ ...s, [key]: value }));

  function updateVariant(key: string, patch: Partial<ProductVariantRow>) {
    setV((s) => ({ ...s, variants: s.variants.map((r) => (r.key === key ? { ...r, ...patch } : r)) }));
  }

  function addVariant() {
    setV((s) => ({
      ...s,
      variants: [
        ...s.variants,
        { key: nextKey(), name: "", nameAm: "", priceDelta: "0", isDefault: s.variants.length === 0, isAvailable: true },
      ],
    }));
  }

  function removeVariant(key: string) {
    setV((s) => {
      const rest = s.variants.filter((r) => r.key !== key);
      if (rest.length > 0 && !rest.some((r) => r.isDefault)) rest[0] = { ...rest[0]!, isDefault: true };
      return { ...s, variants: rest };
    });
  }

  function toggleAddOn(id: string) {
    setV((s) => ({
      ...s,
      addOnIds: s.addOnIds.includes(id) ? s.addOnIds.filter((a) => a !== id) : [...s.addOnIds, id],
    }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const basePrice = Number(v.basePrice);
    if (!v.categoryId) return setError("Choose a category.");
    if (v.name.trim().length < 2) return setError("Product name must be at least 2 characters.");
    if (!v.description.trim()) return setError("Description is required.");
    if (v.basePrice.trim() === "" || Number.isNaN(basePrice) || basePrice < 0) return setError("Enter a valid base price (0 or more).");
    for (const r of v.variants) {
      if (!r.name.trim()) return setError("Every size / option needs a name (or remove the empty row).");
      if (Number.isNaN(Number(r.priceDelta))) return setError(`Price adjustment for “${r.name}” must be a number.`);
    }
    const prep = v.prepMinutes.trim() === "" ? null : Number(v.prepMinutes);
    if (prep !== null && (Number.isNaN(prep) || prep < 0)) return setError("Prep time must be a positive number of minutes.");

    startTransition(async () => {
      const res = await saveProduct({
        id: v.id ?? null,
        categoryId: v.categoryId,
        name: v.name,
        nameAm: v.nameAm,
        slug: v.slug ?? "",
        description: v.description,
        descriptionAm: v.descriptionAm,
        basePrice,
        image: v.image,
        isAvailable: v.isAvailable,
        isFeatured: v.isFeatured,
        isPopular: v.isPopular,
        sortOrder: Number(v.sortOrder) || 0,
        prepMinutes: prep,
        variants: v.variants.map((r) => ({
          id: r.id ?? null,
          name: r.name,
          nameAm: r.nameAm,
          priceDelta: Number(r.priceDelta) || 0,
          isDefault: r.isDefault,
          isAvailable: r.isAvailable,
        })),
        addOnIds: v.addOnIds,
      });
      if (res.ok && res.id) {
        router.push(`/admin/menu/${res.id}?saved=1`);
        router.refresh();
      } else if (!res.ok) {
        setError(res.error);
      }
    });
  }

  function handleDelete() {
    if (!v.id) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteProduct(v.id!);
      if (res.ok) {
        router.push("/admin/menu?deleted=1");
        router.refresh();
      } else {
        setConfirmDelete(false);
        setError(res.error);
      }
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <section className="card p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-forest-950">Basics</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pf-name">Name (English) *</label>
              <input id="pf-name" className="input" value={v.name} onChange={(e) => set("name", e.target.value)} maxLength={100} required />
            </div>
            <div>
              <label className="label" htmlFor="pf-nameAm">Name (Amharic)</label>
              <input id="pf-nameAm" className="input" lang="am" value={v.nameAm} onChange={(e) => set("nameAm", e.target.value)} maxLength={120} />
              <p className="hint">Falls back to the English name if left empty.</p>
            </div>
            <div>
              <label className="label" htmlFor="pf-cat">Category *</label>
              <select id="pf-cat" className="input" value={v.categoryId} onChange={(e) => set("categoryId", e.target.value)} required>
                <option value="">Choose a category…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.isActive ? "" : " (hidden)"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pf-slug">URL slug</label>
              <input id="pf-slug" className="input" value={v.slug} onChange={(e) => set("slug", e.target.value)} maxLength={80} placeholder="auto-generated from name" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="pf-desc">Description (English) *</label>
              <textarea id="pf-desc" className="input min-h-24" value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={1200} required />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="pf-descAm">Description (Amharic)</label>
              <textarea id="pf-descAm" className="input min-h-24" lang="am" value={v.descriptionAm} onChange={(e) => set("descriptionAm", e.target.value)} maxLength={1500} />
              <p className="hint">Falls back to the English description if left empty.</p>
            </div>
          </div>
        </section>

        <section className="card p-5">
          <div className="mb-1 flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-forest-950">Sizes &amp; options</h2>
            <button type="button" onClick={addVariant} className="btn btn-soft btn-sm">
              <Plus size={14} />
              Add size
            </button>
          </div>
          <p className="mb-4 text-sm text-ink-soft">
            Optional. Each size adds its price adjustment to the base price — e.g. base 250 ETB with a “Large +50” option sells at 300 ETB. Leave empty for single-size items.
          </p>
          {v.variants.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-cream-50 px-4 py-6 text-center text-sm text-ink-muted">
              No sizes — the product sells at its base price.
            </div>
          ) : (
            <div className="space-y-3">
              {v.variants.map((r, idx) => (
                <div key={r.key} className="rounded-xl border border-line bg-cream-50/60 p-3">
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_110px_auto]">
                    <div>
                      <label className="label text-xs" htmlFor={`${r.key}-name`}>Name (English) *</label>
                      <input id={`${r.key}-name`} className="input py-2" value={r.name} onChange={(e) => updateVariant(r.key, { name: e.target.value })} placeholder="e.g. Large" maxLength={60} />
                    </div>
                    <div>
                      <label className="label text-xs" htmlFor={`${r.key}-nameAm`}>Name (Amharic)</label>
                      <input id={`${r.key}-nameAm`} className="input py-2" lang="am" value={r.nameAm} onChange={(e) => updateVariant(r.key, { nameAm: e.target.value })} placeholder="e.g. ትልቅ" maxLength={60} />
                    </div>
                    <div>
                      <label className="label text-xs" htmlFor={`${r.key}-delta`}>Price +/− (ETB)</label>
                      <input id={`${r.key}-delta`} className="input py-2" type="number" step="0.01" value={r.priceDelta} onChange={(e) => updateVariant(r.key, { priceDelta: e.target.value })} />
                    </div>
                    <div className="flex items-end">
                      <button type="button" onClick={() => removeVariant(r.key)} className="btn btn-ghost btn-sm text-rose-700" aria-label={`Remove ${r.name || "size"}`}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-4 text-sm">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="radio"
                        name="default-variant"
                        checked={r.isDefault}
                        onChange={() => setV((s) => ({ ...s, variants: s.variants.map((x) => ({ ...x, isDefault: x.key === r.key })) }))}
                        className="h-4 w-4 accent-forest-700"
                      />
                      Default selection
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input type="checkbox" checked={r.isAvailable} onChange={(e) => updateVariant(r.key, { isAvailable: e.target.checked })} className="h-4 w-4 accent-forest-700" />
                      Available
                    </label>
                    {idx === 0 && v.variants.length > 1 && <span className="text-xs text-ink-muted">Customers must pick one size.</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-1 font-display text-lg font-semibold text-forest-950">Add-ons</h2>
          <p className="mb-4 text-sm text-ink-soft">Extras customers can tick when ordering this product. Manage the list under <Link href="/admin/addons" className="font-medium text-forest-700 underline">Add-ons</Link>.</p>
          {addOns.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-cream-50 px-4 py-5 text-center text-sm text-ink-muted">No add-ons exist yet.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {addOns.map((a) => (
                <label
                  key={a.id}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition",
                    v.addOnIds.includes(a.id) ? "border-forest-400 bg-forest-50" : "border-line bg-white hover:border-forest-200",
                    !a.isActive && "opacity-60",
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <input type="checkbox" checked={v.addOnIds.includes(a.id)} onChange={() => toggleAddOn(a.id)} className="h-4 w-4 accent-forest-700" />
                    <span>
                      {a.name}
                      {!a.isActive && <span className="ml-1 text-xs text-ink-muted">(inactive)</span>}
                    </span>
                  </span>
                  <span className="text-ink-muted">+{a.price} ETB</span>
                </label>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Sidebar */}
      <div className="space-y-6">
        <section className="card p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-forest-950">Price &amp; photo</h2>
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="pf-price">Base price (ETB) *</label>
              <input id="pf-price" className="input" type="number" inputMode="decimal" min="0" step="0.01" value={v.basePrice} onChange={(e) => set("basePrice", e.target.value)} required />
              <p className="hint">Before any size adjustments or add-ons.</p>
            </div>
            <ImageUpload value={v.image} onChange={(url) => set("image", url)} label="Product photo" aspect="square" hint="JPG/PNG/WebP · auto-resized · square looks best." />
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 font-display text-lg font-semibold text-forest-950">Visibility</h2>
          <div className="space-y-2.5 text-sm">
            {(
              [
                ["isAvailable", "Available for ordering", "Turn off to show as sold out."],
                ["isFeatured", "Featured", "Show on the home page and featured filters."],
                ["isPopular", "Popular pick", "Show in popular sections."],
              ] as const
            ).map(([key, title, hint]) => (
              <label key={key} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-cream-50/60 px-3 py-2.5">
                <input type="checkbox" checked={v[key]} onChange={(e) => set(key, e.target.checked)} className="mt-0.5 h-4 w-4 accent-forest-700" />
                <span>
                  <span className="block font-medium text-forest-950">{title}</span>
                  <span className="block text-xs text-ink-muted">{hint}</span>
                </span>
              </label>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="label text-xs" htmlFor="pf-sort">Sort order</label>
              <input id="pf-sort" className="input py-2" type="number" step="1" value={v.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} />
            </div>
            <div>
              <label className="label text-xs" htmlFor="pf-prep">Prep time (min)</label>
              <input id="pf-prep" className="input py-2" type="number" min="0" step="1" value={v.prepMinutes} onChange={(e) => set("prepMinutes", e.target.value)} placeholder="Optional" />
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-2">
          <button type="submit" className="btn btn-primary btn-lg w-full" disabled={pending}>
            {pending ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
            {v.id ? "Save changes" : "Create product"}
          </button>
          {v.id && v.slug && (
            <Link href={`/product/${v.slug}`} target="_blank" className="btn btn-soft btn-md w-full">
              <ExternalLink size={15} />
              View on website
            </Link>
          )}
          {v.id && !confirmDelete && (
            <button type="button" onClick={() => setConfirmDelete(true)} className="btn btn-ghost btn-md w-full text-rose-700" disabled={pending}>
              <Trash2 size={15} />
              Delete product
            </button>
          )}
          {v.id && confirmDelete && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
              <p className="mb-2 font-medium">Delete this product permanently? Products with order history cannot be deleted — mark them sold out instead.</p>
              <div className="flex gap-2">
                <button type="button" onClick={handleDelete} className="btn btn-danger btn-sm flex-1" disabled={pending}>
                  Yes, delete
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="btn btn-soft btn-sm flex-1" disabled={pending}>
                  Keep
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
