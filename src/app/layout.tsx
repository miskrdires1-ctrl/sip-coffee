import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Noto_Sans_Ethiopic } from "next/font/google";
import "./globals.css";
import { getLang } from "@/lib/lang-server";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" });
const ethiopic = Noto_Sans_Ethiopic({ subsets: ["ethiopic"], variable: "--font-ethiopic", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Sip Coffee — Coffee · Kitchen · Catering",
    template: "%s · Sip Coffee",
  },
  description:
    "Sip Coffee — freshly brewed coffee, cooked-to-order kitchen favourites and full-service catering. Order online for delivery or pickup; pay cash on delivery.",
  applicationName: "Sip Coffee",
  icons: {
    icon: [
      { url: "/brand/favicon.ico", sizes: "any" },
      { url: "/brand/logo-192.png", type: "image/png", sizes: "192x192" },
      { url: "/brand/logo-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    siteName: "Sip Coffee",
    title: "Sip Coffee — Coffee · Kitchen · Catering",
    description: "Sip together, stay forever. Fresh coffee, honest food and catering for every occasion.",
    images: [{ url: "/brand/og-image.jpg", width: 1200, height: 630, alt: "Sip Coffee" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sip Coffee — Coffee · Kitchen · Catering",
    description: "Fresh coffee, honest food and catering for every occasion.",
    images: ["/brand/og-image.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#10261c",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${inter.variable} ${fraunces.variable} ${ethiopic.variable}`}>
      <body>{children}</body>
    </html>
  );
}
