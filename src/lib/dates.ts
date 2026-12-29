export const ADDIS_TZ = "Africa/Addis_Ababa";

/** YYYY-MM-DD in Addis Ababa time. */
export function addisYmd(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ADDIS_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Start of the Addis calendar day containing `d`. */
export function addisStartOfDay(d: Date = new Date()): Date {
  return new Date(`${addisYmd(d)}T00:00:00+03:00`);
}

/** Start of the Addis calendar day after `d`. */
export function addisEndOfDay(d: Date = new Date()): Date {
  const start = addisStartOfDay(d);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

/** Addis calendar date at midnight for a YYYY-MM-DD string. */
export function addisDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00+03:00`);
}

/** Monday-based start of the week containing `d` (Addis time). */
export function addisStartOfWeek(d: Date = new Date()): Date {
  const start = addisStartOfDay(d);
  const dow = new Intl.DateTimeFormat("en-US", { timeZone: ADDIS_TZ, weekday: "short" }).format(d);
  const idx = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(dow);
  return addDays(start, -idx);
}

export function addisStartOfMonth(d: Date = new Date()): Date {
  return addisDate(`${addisYmd(d).slice(0, 7)}-01`);
}

export function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-GB", { timeZone: ADDIS_TZ, day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function fmtDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ADDIS_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export function fmtTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat("en-GB", { timeZone: ADDIS_TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

/** For <input type="date">: YYYY-MM-DD. */
export function toDateInput(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  return addisYmd(date);
}

export function relativeTime(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const diff = Date.now() - date.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return fmtDate(date);
}
