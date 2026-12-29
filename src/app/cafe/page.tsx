import { CafeMenu } from "@/components/cafe/CafeMenu";
import { getMenu } from "@/lib/catalog";
import { getLang } from "@/lib/lang-server";
import { getCopy } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function CafePage() {
  const [lang, menu] = await Promise.all([getLang(), getMenu()]);
  const t = getCopy(lang);
  return <CafeMenu categories={menu.categories} products={menu.products} lang={lang} t={t.menuPage} tc={t} />;
}
