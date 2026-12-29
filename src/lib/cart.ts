export type CartAddOn = { id: string; name: string; nameAm: string | null; price: number };

export type CartItem = {
  key: string;
  productId: string;
  slug: string;
  name: string;
  nameAm: string | null;
  image: string | null;
  variantId: string | null;
  variantName: string | null;
  variantNameAm: string | null;
  unitPrice: number;
  addOns: CartAddOn[];
  quantity: number;
  instructions: string;
};

export type CartInput = Omit<CartItem, "key" | "quantity" | "instructions"> & {
  quantity?: number;
  instructions?: string;
};

export function makeCartKey(input: Pick<CartInput, "productId" | "variantId" | "addOns">): string {
  const addOnIds = input.addOns
    .map((a) => a.id)
    .sort()
    .join(",");
  return `${input.productId}|${input.variantId ?? ""}|${addOnIds}`;
}

export function itemUnitTotal(item: CartItem): number {
  const addOns = item.addOns.reduce((sum, a) => sum + a.price, 0);
  return Math.round((item.unitPrice + addOns) * 100) / 100;
}

export function itemLineTotal(item: CartItem): number {
  return Math.round(itemUnitTotal(item) * item.quantity * 100) / 100;
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity, 0);
}

export function cartSubtotal(items: CartItem[]): number {
  return Math.round(items.reduce((sum, i) => sum + itemLineTotal(i), 0) * 100) / 100;
}

const MAX_QTY = 99;

export function sanitizeCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CartItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const i = entry as Record<string, unknown>;
    if (typeof i.productId !== "string" || typeof i.key !== "string") continue;
    if (typeof i.name !== "string" || typeof i.unitPrice !== "number" || !Number.isFinite(i.unitPrice)) continue;
    if (typeof i.quantity !== "number" || !Number.isFinite(i.quantity) || i.quantity < 1) continue;
    const addOns: CartAddOn[] = Array.isArray(i.addOns)
      ? i.addOns
          .filter((a): a is Record<string, unknown> => !!a && typeof a === "object")
          .filter((a) => typeof a.id === "string" && typeof a.name === "string" && typeof a.price === "number")
          .map((a) => ({
            id: a.id as string,
            name: a.name as string,
            nameAm: typeof a.nameAm === "string" ? a.nameAm : null,
            price: a.price as number,
          }))
      : [];
    out.push({
      key: i.key,
      productId: i.productId,
      slug: typeof i.slug === "string" ? i.slug : "",
      name: i.name,
      nameAm: typeof i.nameAm === "string" ? i.nameAm : null,
      image: typeof i.image === "string" ? i.image : null,
      variantId: typeof i.variantId === "string" ? i.variantId : null,
      variantName: typeof i.variantName === "string" ? i.variantName : null,
      variantNameAm: typeof i.variantNameAm === "string" ? i.variantNameAm : null,
      unitPrice: i.unitPrice,
      addOns,
      quantity: Math.min(MAX_QTY, Math.max(1, Math.round(i.quantity))),
      instructions: typeof i.instructions === "string" ? i.instructions : "",
    });
  }
  return out;
}
