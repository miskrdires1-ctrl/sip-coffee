export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number | string | { toString(): string }, currency = "ETB"): string {
  const n = typeof amount === "number" ? amount : Number(amount.toString());
  const formatted = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);
  return `${formatted} ${currency}`;
}

export function formatAmharicMoney(amount: number | string, currency = "ETB"): string {
  const n = typeof amount === "number" ? amount : Number(amount);
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n)} ${currency === "ETB" ? "ብር" : currency}`;
}

export function formatETB(amount: number | string | { toString(): string }, lang: "en" | "am" = "en"): string {
  if (lang === "am") return formatAmharicMoney(Number(amount.toString()));
  return formatMoney(amount);
}
