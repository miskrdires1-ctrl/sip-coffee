import { CartDrawer } from "@/components/cart/CartDrawer";
import { CartProvider } from "@/components/cart/CartProvider";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { getLang } from "@/lib/lang-server";
import { getSettings } from "@/lib/settings";
import { getCopy, lx } from "@/lib/i18n";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [lang, settings] = await Promise.all([getLang(), getSettings()]);
  const t = getCopy(lang);
  return (
    <CartProvider lang={lang}>
      <div className="flex min-h-dvh flex-col">
        <Header
          lang={lang}
          logoUrl={settings?.logoUrl || "/brand/logo-512.png"}
          brandName={lx("en", settings?.name ?? "Sip Coffee", null)}
          brandNameAm={settings?.nameAm || "ሲፕ ኮፊ"}
        />
        <main className="flex-1">{children}</main>
        <Footer settings={settings} lang={lang} />
      </div>
      <CartDrawer />
    </CartProvider>
  );
}
