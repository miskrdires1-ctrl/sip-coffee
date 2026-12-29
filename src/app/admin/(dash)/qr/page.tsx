import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, Info, QrCode, ScanLine } from "lucide-react";
import { requirePageAccess } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/admin/ui";
import { PrintButton } from "@/components/admin/PrintButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Café QR menu · Admin" };

// Deep imports skip qrcode's server entry (which pulls in fs/png) so this stays Workers-safe.
import { create as createQr } from "qrcode/lib/core/qrcode";
import { render as renderSvg } from "qrcode/lib/renderer/svg-tag";

export default async function AdminQrPage() {
  await requirePageAccess("menu");
  const settings = await getSettings();

  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const cafeUrl = `${base}/cafe`;
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(base);
  const qr = createQr(cafeUrl, { errorCorrectionLevel: "M" });
  const qrSvg = renderSvg(qr, { margin: 1, width: 480, color: { dark: "#0a1811ff", light: "#ffffffff" } });

  const brandEn = settings?.name || "Sip Coffee";
  const brandAm = settings?.nameAm || "ሲፕ ኮፊ";
  const logo = settings?.logoUrl || "/brand/logo-512.png";

  return (
    <div>
      <div className="print:hidden">
        <PageHeader
          title="Café QR menu"
          subtitle="A view-only menu for guests sitting in the café. Print the poster below and place it on every table or at the counter — scanning it opens the menu with no cart and no ordering buttons."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <PrintButton label="Print poster" />
              <Link href="/cafe" target="_blank" className="btn btn-soft btn-md">
                <ExternalLink size={15} />
                Open café menu
              </Link>
            </div>
          }
        />

        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div className="card p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-forest-950">
              <ScanLine size={16} className="text-forest-600" />
              What the QR code opens
            </p>
            <p className="mt-1 break-all font-mono text-sm text-forest-800">{cafeUrl}</p>
            <p className="mt-1.5 text-xs text-ink-muted">
              The menu is always live — items, prices, photos and availability update instantly when you edit the menu in the admin.
            </p>
          </div>
          <div className={`card p-4 ${isLocal ? "border-amber-300 bg-amber-50" : ""}`}>
            <p className="flex items-center gap-2 text-sm font-semibold text-forest-950">
              <Info size={16} className={isLocal ? "text-amber-600" : "text-forest-600"} />
              {isLocal ? "Before you print for real" : "Ready to print"}
            </p>
            {isLocal ? (
              <p className="mt-1.5 text-xs text-amber-900">
                The site address is still local, so this QR would only work on this computer. Deploy the site (or set{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5">NEXT_PUBLIC_SITE_URL</code> to your live address) and reload this page — the poster will update
                automatically.
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-ink-muted">
                This poster points at your live site. Use <span className="font-semibold">Print poster</span> (A4 / Letter works well), laminate it and place it on
                tables or at the counter.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Printable poster */}
      <div className="mx-auto max-w-[620px]">
        <div className="print-area rounded-[2rem] border border-line bg-cream-50 px-8 py-10 text-center shadow-sm sm:px-12 sm:py-12">
          <img src={logo} alt={brandEn} className="mx-auto h-20 w-20 rounded-full object-cover ring-2 ring-gold-400/70" />
          <p className="mt-3 font-display text-3xl font-semibold tracking-tight text-forest-950">{brandEn}</p>
          <p className="mt-0.5 text-sm font-medium text-ink-soft">{brandAm}</p>

          <div className="mx-auto mt-6 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px w-16 bg-gold-500/60" />
            <QrCode size={18} className="text-gold-600" />
            <span className="h-px w-16 bg-gold-500/60" />
          </div>

          <h2 className="mt-5 font-display text-4xl font-semibold leading-tight tracking-tight text-forest-950">Scan for our menu</h2>
          <p className="mt-1.5 text-lg text-ink-soft">ምናሌያችንን ለማየት ስካን ያድርጉ</p>

          <div
            className="mx-auto mt-7 w-64 rounded-3xl bg-white p-4 ring-1 ring-line sm:w-72 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
            role="img"
            aria-label={`QR code linking to ${cafeUrl}`}
          />

          <p className="mt-6 text-base font-semibold text-forest-900">View-only menu · order at the counter</p>
          <p className="mt-0.5 text-sm text-ink-soft">ለማየት ብቻ የሚያገለግል ምናሌ · ለማዘዝ በካውንተር ይጠይቁ</p>
          <p className="mt-5 font-mono text-xs text-ink-muted" dir="ltr">
            {cafeUrl}
          </p>
        </div>
      </div>
    </div>
  );
}
