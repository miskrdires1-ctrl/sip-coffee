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
  if (parseHours(s.openingHours).length === 0) gaps.push("openingHours");
  if (!s.mapUrl?.trim()) gaps.push("mapUrl");
  return gaps;
}
