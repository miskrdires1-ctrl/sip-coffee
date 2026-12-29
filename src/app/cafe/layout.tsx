import type { Metadata } from "next";
import Link from "next/link";
import { QrCode } from "lucide-react";
import { getLang } from "@/lib/lang-server";
import { getSettings } from "@/lib/settings";
import { getCopy, lx } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "In-café menu",
  description: "Browse what Sip Coffee serves in the café — coffee, kitchen favourites, juices and desserts. View-only menu for guests scanning the QR code at their table.",
};

export default async function CafeLayout({ children }: { children: React.ReactNode }) {
  const [lang, settings] = await Promise.all([getLang(), getSettings()]);
  const t = getCopy(lang);
  const name = lx(lang, settings?.name || "Sip Coffee", settings?.nameAm || "ሲፕ ኮፊ");
  const logo = settings?.logoUrl || "/brand/logo-512.png";
  const switchHref = `/api/lang?to=${lang === "en" ? "am" : "en"}&next=${encodeURIComponent("/cafe")}`;

  return (
    <div className="flex min-h-dvh flex-col bg-cream-100">
      <header className="sticky top-0 z-40 border-b border-line bg-cream-50/95 backdrop-blur-md">
        <div className="wrap flex items-center justify-between gap-3 py-2.5">
          <Link href="/cafe" className="flex items-center gap-2.5" aria-label={name}>
            <img src={logo} alt="" className="h-10 w-10 rounded-full object-cover ring-1 ring-line" />
            <span className="font-display text-lg font-semibold text-forest-950">{name}</span>
          </Link>
          <a href={switchHref} className="btn btn-soft btn-sm" aria-label={t.nav.switchToLabel}>
            {t.nav.switchTo}
          </a>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-cream-50 py-6">
        <div className="wrap flex flex-col items-center gap-2.5 text-center text-xs text-ink-muted">
          <p className="flex items-center gap-1.5 font-medium">
            <QrCode size={13} />
            {t.cafe.scanNote}
          </p>
          <Link href="/menu" className="btn btn-ghost btn-sm text-forest-800">
            {t.cafe.orderOnline}
          </Link>
        </div>
      </footer>
    </div>
  );
}
