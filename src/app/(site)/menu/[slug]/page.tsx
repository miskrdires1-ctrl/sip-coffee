import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Coffee } from "lucide-react";
import { FeaturedGrid } from "@/components/menu/FeaturedGrid";
import { ProductOrderPanel } from "@/components/menu/ProductOrderPanel";
import { getMenu, getProductBySlug } from "@/lib/catalog";
import { getLang } from "@/lib/lang-server";
import { getCopy, lx } from "@/lib/i18n";
import { formatETB } from "@/lib/money";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Menu" };
  return {
    title: product.name,
    description: product.description.slice(0, 160),
  };
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const [lang, product, menu] = await Promise.all([getLang(), getProductBySlug(slug), getMenu()]);
  if (!product) notFound();
  const t = getCopy(lang);

  const related = menu.products
    .filter((p) => p.categoryId === product.categoryId && p.id !== product.id)
    .slice(0, 4);

  const minDelta = product.variants.length > 0 ? Math.min(...product.variants.map((v) => v.priceDelta)) : 0;

  return (
    <div className="bg-cream-100">
      <div className="wrap py-8 sm:py-10">
        <Link
          href="/menu"
          className="inline-flex items-center gap-2 text-sm font-medium text-forest-800 transition hover:text-forest-950"
        >
          <ArrowLeft size={16} />
          {t.product.backToMenu}
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
          <div className="relative overflow-hidden rounded-3xl border border-line bg-cream-200">
            {(product.image ?? product.categoryImage) ? (
              <img
                src={(product.image ?? product.categoryImage) as string}
                alt={lx(lang, product.name, product.nameAm)}
                className={`aspect-[4/3] h-full w-full object-cover ${!product.isAvailable ? "opacity-60 grayscale" : ""}`}
              />
            ) : (
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-forest-800 to-forest-950 text-cream-100/80">
                <Coffee size={44} strokeWidth={1.4} />
                <span className="font-display text-xs uppercase tracking-[0.24em] text-cream-100/60">Sip Coffee</span>
              </div>
            )}
            <div className="absolute left-4 top-4 flex gap-2">
              {product.isPopular && <span className="badge bg-gold-400 text-forest-950 shadow">{t.menuPage.popular}</span>}
              {product.isFeatured && <span className="badge bg-forest-800 text-cream-50 shadow">{t.menuPage.featured}</span>}
              {!product.isAvailable && <span className="badge bg-cream-50 text-forest-900 shadow">{t.common.soldOut}</span>}
            </div>
          </div>

          <div>
            <Link
              href={`/menu#cat-${product.categorySlug}`}
              className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-600 transition hover:text-gold-700"
            >
              {lx(lang, product.categoryName, product.categoryNameAm)}
            </Link>
            <h1 className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-forest-950 sm:text-4xl">
              {lx(lang, product.name, product.nameAm)}
            </h1>
            <p className="mt-2 text-xl font-bold text-forest-800">
              {product.variants.length > 0 && <span className="mr-1.5 text-sm font-medium text-ink-muted">{t.common.from}</span>}
              {formatETB(product.basePrice + minDelta, lang)}
            </p>
            <p className="prose-sip mt-4 text-[15px] leading-relaxed text-ink-soft">
              {lx(lang, product.description, product.descriptionAm)}
            </p>

            <div className="mt-7 border-t border-line pt-7">
              <ProductOrderPanel product={product} lang={lang} t={t} />
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-16 sm:mt-20">
            <h2 className="font-display text-2xl font-semibold text-forest-950 sm:text-[28px]">{t.product.youMayLike}</h2>
            <div className="mt-6">
              <FeaturedGrid products={related} lang={lang} t={t} />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
