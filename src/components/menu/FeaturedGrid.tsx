"use client";

import { useState } from "react";
import type { ProductDTO } from "@/lib/types";
import type { Copy, Lang } from "@/lib/i18n";
import { Reveal } from "@/components/site/Reveal";
import { ProductCard } from "./ProductCard";
import { ProductDialog } from "./ProductDialog";

export function FeaturedGrid({ products, lang, t }: { products: ProductDTO[]; lang: Lang; t: Copy }) {
  const [selected, setSelected] = useState<ProductDTO | null>(null);
  return (
    <>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {products.map((p, i) => (
          <Reveal key={p.id} delay={(i % 4) * 80} className="h-full">
            <ProductCard product={p} lang={lang} t={t} onSelect={setSelected} />
          </Reveal>
        ))}
      </div>
      {selected && (
        <ProductDialog key={selected.id} product={selected} lang={lang} t={t} onClose={() => setSelected(null)} />
      )}
    </>
  );
}
