import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\u1200-\u137F]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "item";
}

const REF_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function randomRef(length = 6): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) out += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  return out;
}

/** Normalises Ethiopian phone numbers so 0912…, +251912…, 251912… compare equal. */
export function normalizePhone(input: string): string {
  let digits = (input || "").replace(/\D/g, "");
  if (digits.startsWith("251") && digits.length >= 12) digits = "0" + digits.slice(3);
  return digits;
}

export function phonesMatch(a: string, b: string): boolean {
  const na = normalizePhone(a);
  const nb = normalizePhone(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  // tolerate short/long variants of the same subscriber number (last 9 digits)
  return na.length >= 9 && nb.length >= 9 && na.slice(-9) === nb.slice(-9);
}

export function formatDate(date: Date | string, lang: "en" | "am" = "en", withTime = false): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const locale = lang === "am" ? "am-ET" : "en-GB";
  try {
    return new Intl.DateTimeFormat(locale, {
      day: "numeric", month: "short", year: "numeric",
      ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
    }).format(d);
  } catch {
    return d.toISOString().slice(0, withTime ? 16 : 10).replace("T", " ");
  }
}

export function toStringArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string");
  return [];
}
