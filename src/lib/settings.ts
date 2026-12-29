import { cache } from "react";
import type { RestaurantSettings } from "@prisma/client";
import { prisma } from "./prisma";
import type { Lang } from "./i18n";

export type OpeningHourRow = { day: string; open: string; close: string; closed?: boolean };

export const DAY_NAMES: { en: string; am: string }[] = [
  { en: "Monday", am: "ሰኞ" },
  { en: "Tuesday", am: "ማክሰኞ" },
  { en: "Wednesday", am: "ረቡዕ" },
  { en: "Thursday", am: "ሐሙስ" },
  { en: "Friday", am: "ዓርብ" },
  { en: "Saturday", am: "ቅዳሜ" },
  { en: "Sunday", am: "እሑድ" },
];

export function parseHours(value: unknown): OpeningHourRow[] {
  if (!Array.isArray(value)) return [];
  const rows: OpeningHourRow[] = [];
  for (const item of value) {
    if (item && typeof item === "object") {
      const o = item as Record<string, unknown>;
      if (typeof o.day === "string" && typeof o.open === "string" && typeof o.close === "string") {
        rows.push({ day: o.day, open: o.open, close: o.close, closed: Boolean(o.closed) });
      }
    }
  }
  return rows;
}

export function dayLabel(day: string, lang: Lang): string {
  const match = DAY_NAMES.find((d) => d.en.toLowerCase() === day.toLowerCase());
  if (!match) return day;
  return lang === "am" ? match.am : match.en;
}

/** Hours that are actually published: at least one open day with both times set. */
export function publishableHours(value: unknown): OpeningHourRow[] {
  const rows = parseHours(value);
  const hasOpenDay = rows.some((h) => !h.closed && h.open.trim() !== "" && h.close.trim() !== "");
  if (!hasOpenDay) return [];
  return rows.filter((h) => h.closed || (h.open.trim() !== "" && h.close.trim() !== ""));
}

export const DEFAULT_CONTACT_EMAIL = "admin@sipcoffee.et";
export const DEFAULT_ADDRESS = { en: "Addis Ababa", am: "አዲስ አበባ" };
export const DEFAULT_CITY = { en: "Ethiopia", am: "ኢትዮጵያ" };
export const DEFAULT_HOURS: OpeningHourRow[] = [
  { day: "Monday", open: "07:00", close: "21:00" },
  { day: "Tuesday", open: "07:00", close: "21:00" },
  { day: "Wednesday", open: "07:00", close: "21:00" },
  { day: "Thursday", open: "07:00", close: "21:00" },
  { day: "Friday", open: "07:00", close: "21:00" },
  { day: "Saturday", open: "08:00", close: "22:00" },
  { day: "Sunday", open: "08:00", close: "20:00" },
];

export type ContactInfo = {
  phone: string;
  email: string;
  address: string;
  addressAm: string;
  city: string;
  cityAm: string;
  mapUrl: string;
  hours: OpeningHourRow[];
  usingDefaults: { email: boolean; address: boolean; hours: boolean };
};

/** Public contact details with friendly defaults so the site is never blank before the admin fills settings. */
export function getContact(settings: RestaurantSettings | null): ContactInfo {
  const email = settings?.email?.trim() ?? "";
  const address = settings?.address?.trim() ?? "";
  const addressAm = settings?.addressAm?.trim() ?? "";
  const city = settings?.city?.trim() ?? "";
  const hasAddress = address !== "" || addressAm !== "";
  const storedHours = publishableHours(settings?.openingHours);
  return {
    phone: settings?.phone?.trim() ?? "",
    email: email || DEFAULT_CONTACT_EMAIL,
    address: hasAddress ? address : DEFAULT_ADDRESS.en,
    addressAm: hasAddress ? addressAm : DEFAULT_ADDRESS.am,
    city: hasAddress ? city : DEFAULT_CITY.en,
    cityAm: hasAddress ? city : DEFAULT_CITY.am,
    mapUrl: settings?.mapUrl?.trim() ?? "",
    hours: storedHours.length > 0 ? storedHours : DEFAULT_HOURS,
    usingDefaults: { email: email === "", address: !hasAddress, hours: storedHours.length === 0 },
  };
}

export const getSettings = cache(async (): Promise<RestaurantSettings | null> => {
  try {
    return await prisma.restaurantSettings.findUnique({ where: { id: 1 } });
  } catch {
    return null;
  }
});

export function profileGaps(s: RestaurantSettings | null): string[] {
  if (!s) return ["settings"];
  const gaps: string[] = [];
  if (!s.phone?.trim()) gaps.push("phone");
  if (!s.email?.trim()) gaps.push("email");
  if (!s.address?.trim()) gaps.push("address");
  if (publishableHours(s.openingHours).length === 0) gaps.push("openingHours");
  if (!s.mapUrl?.trim()) gaps.push("mapUrl");
  return gaps;
}
