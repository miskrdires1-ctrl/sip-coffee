export const DEFAULT_ZONE_ETA_MINUTES = 45;

export function estimateEtaMinutes(opts: {
  prepMinutes: number;
  fulfillment: "DELIVERY" | "PICKUP";
  zoneEtaMinutes?: number | null;
}): number {
  const prep = Math.max(0, Math.round(opts.prepMinutes || 0));
  if (opts.fulfillment === "PICKUP") return prep;
  return prep + Math.max(1, Math.round(opts.zoneEtaMinutes ?? DEFAULT_ZONE_ETA_MINUTES));
}
