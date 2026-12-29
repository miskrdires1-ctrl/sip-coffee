import type { Metadata } from "next";
import { MenuBrowser } from "@/components/menu/MenuBrowser";
import { getMenu } from "@/lib/catalog";
import { getLang } from "@/lib/lang-server";
import { getCopy } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Menu",
  description:
    "Browse the full Sip Coffee menu — traditional dishes, breakfast, burgers, pizza, fresh juices, coffee, tea and desserts. Order online for delivery or pickup.",
};

export default async function MenuPage() {
  const [lang, menu] = await Promise.all([getLang(), getMenu()]);
  const t = getCopy(lang);
  return <MenuBrowser categories={menu.categories} products={menu.products} lang={lang} t={t} />;
}
