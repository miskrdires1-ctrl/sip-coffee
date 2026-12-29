import Link from "next/link";
import { ArrowLeft, Coffee } from "lucide-react";

export default function SiteNotFound() {
  return (
    <div className="bg-cream-50">
      <div className="wrap flex flex-col items-center py-24 text-center sm:py-32">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-forest-800 text-gold-300">
          <Coffee size={28} />
        </div>
        <p className="mt-6 font-display text-6xl font-semibold tracking-tight text-forest-950">404</p>
        <h1 className="mt-3 font-display text-2xl font-semibold text-forest-900">This page is not on the menu.</h1>
        <p className="mt-2 max-w-md text-[15px] text-ink-soft">
          The page you are looking for may have moved or no longer exists. Try the menu instead — it is always fresh.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/menu" className="btn btn-primary btn-md">
            <ArrowLeft size={16} />
            Browse the menu
          </Link>
          <Link href="/" className="btn btn-outline btn-md">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
