"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2, Save } from "lucide-react";
import { saveSettings } from "@/app/admin/(dash)/settings/actions";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { cn } from "@/lib/utils";

export type SettingsHourRow = { day: string; open: string; close: string; closed: boolean };

export type SettingsFormValues = {
  name: string;
  nameAm: string;
  tagline: string;
  taglineAm: string;
  logoUrl: string | null;
  heroTitle: string;
  heroTitleAm: string;
  heroSubtitle: string;
  heroSubtitleAm: string;
  heroImage: string | null;
  aboutTitle: string;
  aboutTitleAm: string;
  aboutText: string;
  aboutTextAm: string;
  aboutImage: string | null;
  cateringIntro: string;
  cateringIntroAm: string;
  cateringImage: string | null;
  phone: string;
  phoneAlt: string;
  email: string;
  address: string;
  addressAm: string;
  city: string;
  mapUrl: string;
  openingHours: SettingsHourRow[];
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  cateringEnabled: boolean;
  deliveryFee: string;
  prepMinutes: string;
  freeDeliveryThreshold: string;
  minOrderAmount: string;
  deliveryNote: string;
  deliveryNoteAm: string;
  defaultLanguage: "en" | "am";
  facebook: string;
  instagram: string;
  tiktok: string;
  telegram: string;
  twitter: string;
};

function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  placeholder,
  type = "text",
  lang,
  maxLength,
  required,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  placeholder?: string;
  type?: string;
  lang?: string;
  maxLength?: number;
  required?: boolean;
  inputMode?: "text" | "decimal" | "numeric" | "tel" | "email" | "url";
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </label>
      <input
        id={id}
        className="input"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        lang={lang}
        maxLength={maxLength}
        required={required}
        inputMode={inputMode}
        min={type === "number" ? "0" : undefined}
        step={type === "number" ? "0.01" : undefined}
      />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

function AreaField({
  id,
  label,
  value,
  onChange,
  hint,
  rows = 3,
  lang,
  maxLength,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  rows?: number;
  lang?: string;
  maxLength?: number;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <textarea id={id} className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} lang={lang} maxLength={maxLength} />
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

function Toggle({ id, checked, onChange, label, hint }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label htmlFor={id} className={cn("flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition", checked ? "border-forest-300 bg-forest-50/60" : "border-line bg-white")}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-forest-700" />
      <span>
        <span className="font-medium text-forest-950">{label}</span>
        {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
      </span>
    </label>
  );
}

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <h2 className="font-display text-lg font-semibold text-forest-950">{title}</h2>
      {desc && <p className="mt-0.5 text-sm text-ink-muted">{desc}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

const parseAmount = (s: string): number | null => {
  const t = s.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

// Mirrors how saveSettings normalises input (trimming, Amharic fallback to English, number formatting)
// so the form's local state matches the record the server returns after a save.
function storedShape(x: SettingsFormValues): SettingsFormValues {
  const t = (s: string) => s.trim();
  const fee = parseAmount(x.deliveryFee) ?? 0;
  const prepRaw = parseAmount(x.prepMinutes);
  const prep = prepRaw == null || !Number.isFinite(prepRaw) ? 25 : Math.min(600, Math.max(0, Math.round(prepRaw)));
  const free = parseAmount(x.freeDeliveryThreshold);
  const min = parseAmount(x.minOrderAmount) ?? 0;
  return {
    ...x,
    name: t(x.name),
    nameAm: t(x.nameAm) || t(x.name),
    tagline: t(x.tagline),
    taglineAm: t(x.taglineAm) || t(x.tagline),
    logoUrl: x.logoUrl?.trim() || null,
    heroTitle: t(x.heroTitle),
    heroTitleAm: t(x.heroTitleAm) || t(x.heroTitle),
    heroSubtitle: t(x.heroSubtitle),
    heroSubtitleAm: t(x.heroSubtitleAm) || t(x.heroSubtitle),
    heroImage: x.heroImage?.trim() || null,
    aboutTitle: t(x.aboutTitle),
    aboutTitleAm: t(x.aboutTitleAm) || t(x.aboutTitle),
    aboutText: t(x.aboutText),
    aboutTextAm: t(x.aboutTextAm) || t(x.aboutText),
    aboutImage: x.aboutImage?.trim() || null,
    cateringIntro: t(x.cateringIntro),
    cateringIntroAm: t(x.cateringIntroAm) || t(x.cateringIntro),
    cateringImage: x.cateringImage?.trim() || null,
    phone: t(x.phone),
    phoneAlt: t(x.phoneAlt),
    email: t(x.email),
    address: t(x.address),
    addressAm: t(x.addressAm) || t(x.address),
    city: t(x.city),
    mapUrl: t(x.mapUrl),
    openingHours: x.openingHours.map((h) => ({ day: h.day, open: h.closed ? "" : h.open.trim(), close: h.closed ? "" : h.close.trim(), closed: h.closed })),
    deliveryFee: String(Number(fee)),
    prepMinutes: String(prep),
    freeDeliveryThreshold: free != null && Number.isFinite(free) ? String(Number(free)) : "",
    minOrderAmount: String(Number(min)),
    deliveryNote: t(x.deliveryNote),
    deliveryNoteAm: t(x.deliveryNoteAm),
    facebook: t(x.facebook),
    instagram: t(x.instagram),
    tiktok: t(x.tiktok),
    telegram: t(x.telegram),
    twitter: t(x.twitter),
  };
}

export function SettingsForm({ initial }: { initial: SettingsFormValues }) {
  const router = useRouter();
  const [v, setV] = useState<SettingsFormValues>(initial);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const topRef = useRef<HTMLDivElement>(null);

  const dirty = useMemo(() => JSON.stringify(storedShape(v)) !== JSON.stringify(initial), [v, initial]);

  const set = <K extends keyof SettingsFormValues>(k: K, value: SettingsFormValues[K]) => {
    setSavedAt(null);
    setV((prev) => ({ ...prev, [k]: value }));
  };

  function setHour(index: number, patch: Partial<SettingsHourRow>) {
    setSavedAt(null);
    setV((prev) => ({ ...prev, openingHours: prev.openingHours.map((h, i) => (i === index ? { ...h, ...patch } : h)) }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const deliveryFee = parseAmount(v.deliveryFee) ?? 0;
    const prepRaw = parseAmount(v.prepMinutes);
    const prepMinutes = prepRaw == null || Number.isNaN(prepRaw) ? 25 : Math.min(600, Math.max(0, Math.round(prepRaw)));
    const freeThreshold = parseAmount(v.freeDeliveryThreshold);
    const minOrder = parseAmount(v.minOrderAmount) ?? 0;
    if (Number.isNaN(deliveryFee)) return fail("Delivery fee must be a number (use 0 for free delivery).");
    if (prepRaw != null && (Number.isNaN(prepRaw) || prepRaw < 0 || prepRaw > 600)) return fail("Average prep time must be between 0 and 600 minutes.");
    if (freeThreshold != null && Number.isNaN(freeThreshold)) return fail("Free delivery threshold must be a number, or leave it empty.");
    if (Number.isNaN(minOrder)) return fail("Minimum order amount must be a number (use 0 for none).");
    if (!v.deliveryEnabled && !v.pickupEnabled) return fail("Enable at least one fulfilment option — delivery or pickup — so customers can order.");
    for (const h of v.openingHours) {
      if (!h.closed && (!h.open || !h.close)) return fail(`Set opening and closing times for ${h.day}, or tick “Closed”.`);
    }

    startTransition(async () => {
      const res = await saveSettings({
        name: v.name,
        nameAm: v.nameAm,
        tagline: v.tagline,
        taglineAm: v.taglineAm,
        logoUrl: v.logoUrl,
        heroTitle: v.heroTitle,
        heroTitleAm: v.heroTitleAm,
        heroSubtitle: v.heroSubtitle,
        heroSubtitleAm: v.heroSubtitleAm,
        heroImage: v.heroImage,
        aboutTitle: v.aboutTitle,
        aboutTitleAm: v.aboutTitleAm,
        aboutText: v.aboutText,
        aboutTextAm: v.aboutTextAm,
        aboutImage: v.aboutImage,
        cateringIntro: v.cateringIntro,
        cateringIntroAm: v.cateringIntroAm,
        cateringImage: v.cateringImage,
        phone: v.phone,
        phoneAlt: v.phoneAlt,
        email: v.email,
        address: v.address,
        addressAm: v.addressAm,
        city: v.city,
        mapUrl: v.mapUrl,
        openingHours: v.openingHours.map((h) => ({ day: h.day, open: h.open, close: h.close, closed: h.closed })),
        deliveryEnabled: v.deliveryEnabled,
        pickupEnabled: v.pickupEnabled,
        cateringEnabled: v.cateringEnabled,
        deliveryFee,
        prepMinutes,
        freeDeliveryThreshold: freeThreshold,
        minOrderAmount: minOrder,
        deliveryNote: v.deliveryNote,
        deliveryNoteAm: v.deliveryNoteAm,
        defaultLanguage: v.defaultLanguage,
        facebook: v.facebook,
        instagram: v.instagram,
        tiktok: v.tiktok,
        telegram: v.telegram,
        twitter: v.twitter,
      });
      if (res.ok) {
        setSavedAt(Date.now());
        setV(storedShape(v));
        router.refresh();
      } else {
        setError(res.error);
        topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  function fail(message: string) {
    setError(message);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <form onSubmit={submit} noValidate>
      <div ref={topRef} className="scroll-mt-24" />
      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Settings were not saved</p>
            <p>{error}</p>
          </div>
        </div>
      )}
      {savedAt && !dirty && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          <Check size={16} className="shrink-0" />
          Settings saved. Changes are live on the website.
        </div>
      )}

      <div className="space-y-6">
        <Section title="Brand & hero" desc="The name, logo and headline customers see first on the homepage.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="s-name" label="Brand name (English)" value={v.name} onChange={(x) => set("name", x)} required maxLength={80} />
            <TextField id="s-nameAm" label="Brand name (Amharic)" value={v.nameAm} onChange={(x) => set("nameAm", x)} lang="am" maxLength={100} />
            <TextField id="s-tagline" label="Tagline (English)" value={v.tagline} onChange={(x) => set("tagline", x)} required maxLength={160} />
            <TextField id="s-taglineAm" label="Tagline (Amharic)" value={v.taglineAm} onChange={(x) => set("taglineAm", x)} lang="am" maxLength={200} />
            <div className="sm:col-span-2">
              <ImageUpload value={v.logoUrl} onChange={(url) => set("logoUrl", url)} label="Logo" hint="Square image with transparent or matching background. Leave empty to use the built-in Sip Coffee logo." aspect="square" maxWidth={512} />
            </div>
            <TextField id="s-heroTitle" label="Hero title (English)" value={v.heroTitle} onChange={(x) => set("heroTitle", x)} required maxLength={120} />
            <TextField id="s-heroTitleAm" label="Hero title (Amharic)" value={v.heroTitleAm} onChange={(x) => set("heroTitleAm", x)} lang="am" maxLength={160} />
            <AreaField id="s-heroSub" label="Hero subtitle (English)" value={v.heroSubtitle} onChange={(x) => set("heroSubtitle", x)} rows={2} maxLength={400} />
            <AreaField id="s-heroSubAm" label="Hero subtitle (Amharic)" value={v.heroSubtitleAm} onChange={(x) => set("heroSubtitleAm", x)} rows={2} lang="am" maxLength={500} />
            <div className="sm:col-span-2">
              <ImageUpload value={v.heroImage} onChange={(url) => set("heroImage", url)} label="Hero background image" hint="Wide landscape photo (about 1600×900). Shown behind dark green overlay." />
            </div>
          </div>
        </Section>

        <Section title="About the café" desc="The story section on the About page and homepage.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="s-aboutTitle" label="About title (English)" value={v.aboutTitle} onChange={(x) => set("aboutTitle", x)} required maxLength={120} />
            <TextField id="s-aboutTitleAm" label="About title (Amharic)" value={v.aboutTitleAm} onChange={(x) => set("aboutTitleAm", x)} lang="am" maxLength={160} />
            <AreaField id="s-aboutText" label="About text (English)" value={v.aboutText} onChange={(x) => set("aboutText", x)} rows={6} maxLength={4000} />
            <AreaField id="s-aboutTextAm" label="About text (Amharic)" value={v.aboutTextAm} onChange={(x) => set("aboutTextAm", x)} rows={6} lang="am" maxLength={5000} />
            <div className="sm:col-span-2">
              <ImageUpload value={v.aboutImage} onChange={(url) => set("aboutImage", url)} label="About image" hint="Optional photo of the café, team or interior." />
            </div>
          </div>
        </Section>

        <Section title="Catering page intro" desc="Short introduction shown at the top of the Catering page.">
          <div className="grid gap-4 sm:grid-cols-2">
            <AreaField id="s-catIntro" label="Catering intro (English)" value={v.cateringIntro} onChange={(x) => set("cateringIntro", x)} rows={4} maxLength={1500} />
            <AreaField id="s-catIntroAm" label="Catering intro (Amharic)" value={v.cateringIntroAm} onChange={(x) => set("cateringIntroAm", x)} rows={4} lang="am" maxLength={1800} />
            <div className="sm:col-span-2">
              <ImageUpload value={v.cateringImage} onChange={(url) => set("cateringImage", url)} label="Catering image" hint="Photo of a catered event, buffet or setup." />
            </div>
          </div>
        </Section>

        <Section title="Contact & location" desc="Shown in the footer, contact page and order confirmations. Only publish details you want customers to see.">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="s-phone" label="Primary phone" value={v.phone} onChange={(x) => set("phone", x)} type="tel" inputMode="tel" placeholder="+251 …" maxLength={40} hint="Displayed and used for tel: links and order questions." />
            <TextField id="s-phoneAlt" label="Secondary phone (optional)" value={v.phoneAlt} onChange={(x) => set("phoneAlt", x)} type="tel" inputMode="tel" placeholder="+251 …" maxLength={40} />
            <TextField id="s-email" label="Email address" value={v.email} onChange={(x) => set("email", x)} type="email" inputMode="email" placeholder="hello@…" maxLength={120} />
            <TextField id="s-city" label="City" value={v.city} onChange={(x) => set("city", x)} placeholder="Addis Ababa" maxLength={80} />
            <TextField id="s-address" label="Address (English)" value={v.address} onChange={(x) => set("address", x)} placeholder="Street, area, building…" maxLength={240} />
            <TextField id="s-addressAm" label="Address (Amharic)" value={v.addressAm} onChange={(x) => set("addressAm", x)} lang="am" maxLength={300} />
            <div className="sm:col-span-2">
              <TextField id="s-map" label="Map link" value={v.mapUrl} onChange={(x) => set("mapUrl", x)} type="url" inputMode="url" placeholder="https://maps.google.com/…" maxLength={500} hint="Google Maps share link. Shown as a “Get directions” button." />
            </div>
          </div>
        </Section>

        <Section title="Opening hours" desc="Used on the homepage, contact page and to show an “Open now / Closed” indicator. Times use Addis Ababa time (24-hour).">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="pb-2 pr-3 font-semibold">Day</th>
                  <th className="pb-2 pr-3 font-semibold">Closed</th>
                  <th className="pb-2 pr-3 font-semibold">Opens</th>
                  <th className="pb-2 font-semibold">Closes</th>
                </tr>
              </thead>
              <tbody>
                {v.openingHours.map((h, i) => (
                  <tr key={h.day} className={cn(!h.closed && "border-t border-line-soft")}>
                    <td className="py-2 pr-3 font-medium text-forest-950">{h.day}</td>
                    <td className="py-2 pr-3">
                      <input type="checkbox" checked={h.closed} onChange={(e) => setHour(i, { closed: e.target.checked })} className="h-4 w-4 accent-forest-700" aria-label={`${h.day} closed`} />
                    </td>
                    <td className="py-2 pr-3">
                      <input type="time" className="input w-32 py-1.5 text-sm disabled:bg-cream-100 disabled:text-ink-muted" value={h.open} onChange={(e) => setHour(i, { open: e.target.value })} disabled={h.closed} aria-label={`${h.day} opening time`} />
                    </td>
                    <td className="py-2">
                      <input type="time" className="input w-32 py-1.5 text-sm disabled:bg-cream-100 disabled:text-ink-muted" value={h.close} onChange={(e) => setHour(i, { close: e.target.value })} disabled={h.closed} aria-label={`${h.day} closing time`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Ordering & delivery" desc="Control how customers can order, delivery fees and minimum order rules. Fees are calculated again on the server at checkout.">
          <div className="grid gap-3 sm:grid-cols-3">
            <Toggle id="s-delivery" checked={v.deliveryEnabled} onChange={(x) => set("deliveryEnabled", x)} label="Delivery enabled" hint="Let customers request delivery" />
            <Toggle id="s-pickup" checked={v.pickupEnabled} onChange={(x) => set("pickupEnabled", x)} label="Pickup enabled" hint="Let customers collect from the café" />
            <Toggle id="s-catering" checked={v.cateringEnabled} onChange={(x) => set("cateringEnabled", x)} label="Catering enabled" hint="Accept catering requests" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TextField id="s-fee" label="Default delivery fee (ETB)" value={v.deliveryFee} onChange={(x) => set("deliveryFee", x)} type="number" inputMode="decimal" hint="Used when no zone-specific fee applies." />
            <TextField id="s-prep" label="Average prep time (minutes)" value={v.prepMinutes} onChange={(x) => set("prepMinutes", x)} type="number" inputMode="numeric" hint="Added to the zone's delivery time to promise customers an arrival time." />
            <TextField id="s-free" label="Free delivery from (ETB)" value={v.freeDeliveryThreshold} onChange={(x) => set("freeDeliveryThreshold", x)} type="number" inputMode="decimal" hint="Leave empty to never offer free delivery." />
            <TextField id="s-min" label="Minimum order (ETB)" value={v.minOrderAmount} onChange={(x) => set("minOrderAmount", x)} type="number" inputMode="decimal" hint="Use 0 for no minimum." />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <AreaField id="s-delNote" label="Delivery note (English)" value={v.deliveryNote} onChange={(x) => set("deliveryNote", x)} rows={2} maxLength={400} hint="Shown at checkout, e.g. delivery times or areas." />
            <AreaField id="s-delNoteAm" label="Delivery note (Amharic)" value={v.deliveryNoteAm} onChange={(x) => set("deliveryNoteAm", x)} rows={2} lang="am" maxLength={500} />
          </div>
        </Section>

        <Section title="Social links & language">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="s-fb" label="Facebook" value={v.facebook} onChange={(x) => set("facebook", x)} type="url" inputMode="url" placeholder="https://facebook.com/…" />
            <TextField id="s-ig" label="Instagram" value={v.instagram} onChange={(x) => set("instagram", x)} type="url" inputMode="url" placeholder="https://instagram.com/…" />
            <TextField id="s-tt" label="TikTok" value={v.tiktok} onChange={(x) => set("tiktok", x)} type="url" inputMode="url" placeholder="https://tiktok.com/@…" />
            <TextField id="s-tg" label="Telegram" value={v.telegram} onChange={(x) => set("telegram", x)} type="url" inputMode="url" placeholder="https://t.me/…" />
            <TextField id="s-x" label="X (Twitter)" value={v.twitter} onChange={(x) => set("twitter", x)} type="url" inputMode="url" placeholder="https://x.com/…" />
            <div>
              <label className="label" htmlFor="s-lang">
                Default website language
              </label>
              <select id="s-lang" className="input" value={v.defaultLanguage} onChange={(e) => set("defaultLanguage", e.target.value as "en" | "am")}>
                <option value="en">English</option>
                <option value="am">አማርኛ (Amharic)</option>
              </select>
              <p className="hint">Used for first-time visitors. Customers can always switch language from the header.</p>
            </div>
          </div>
        </Section>
      </div>

      <div className="sticky bottom-0 z-10 mt-6 flex items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
        <p className="text-xs text-ink-muted">
          {pending ? "Saving…" : dirty ? "You have unsaved changes." : savedAt ? "All changes saved." : "Edit any section, then save."}
        </p>
        <button type="submit" className="btn btn-primary btn-md" disabled={pending || !dirty}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Save settings
        </button>
      </div>
    </form>
  );
}
