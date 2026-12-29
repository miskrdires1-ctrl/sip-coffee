import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getAdminSession } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Staff sign in" };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) redirect("/admin");

  return (
    <div className="grid min-h-dvh bg-cream-100 lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-forest-950 p-12 text-cream-50 lg:flex lg:flex-col lg:justify-between">
        <img src="/images/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-br from-forest-950 via-forest-950/90 to-forest-900/60" />
        <div className="relative flex items-center gap-3">
          <span className="h-12 w-12 overflow-hidden rounded-full ring-2 ring-gold-500/50">
            <img src="/brand/logo-512.png" alt="" className="h-full w-full object-cover" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-xl font-semibold">Sip Coffee</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-400">Coffee · Kitchen · Catering</p>
          </div>
        </div>
        <div className="relative max-w-md">
          <p className="eyebrow text-gold-400">Staff console</p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight">
            Run the kitchen, orders and events from one place.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-cream-100/75">
            Manage the menu, follow every order from the kitchen to the door, and plan catering events with quotations, staff and setup — all in real time.
          </p>
        </div>
        <p className="relative text-xs text-cream-100/50">Sip together, stay forever.</p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="h-12 w-12 overflow-hidden rounded-full ring-2 ring-gold-500/50">
              <img src="/brand/logo-512.png" alt="" className="h-full w-full object-cover" />
            </span>
            <div className="leading-tight">
              <p className="font-display text-xl font-semibold text-forest-950">Sip Coffee</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-700">Admin console</p>
            </div>
          </div>
          <div className="rounded-3xl border border-line bg-white p-7 shadow-sm sm:p-9">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-forest-800 text-gold-300">
              <ShieldCheck size={20} />
            </div>
            <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-forest-950">Staff sign in</h2>
            <p className="mt-1.5 text-sm text-ink-soft">Use the account created for you by the restaurant administrator.</p>
            <div className="mt-6">
              <LoginForm />
            </div>
          </div>
          <Link href="/" className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-forest-800 hover:underline">
            <ArrowLeft size={15} />
            Back to the website
          </Link>
        </div>
      </div>
    </div>
  );
}
