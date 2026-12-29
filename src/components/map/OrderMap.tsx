"use client";

import { MapPin, Navigation } from "lucide-react";
import { LeafletMap } from "./LeafletMap";
import { cn } from "@/lib/utils";

export function OrderMap({
  lat,
  lng,
  title,
  directionsLabel = "Get directions",
  openLabel = "Open in Google Maps",
  className,
}: {
  lat: number;
  lng: number;
  title?: string;
  directionsLabel?: string;
  openLabel?: string;
  className?: string;
}) {
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const open = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  return (
    <div className={className}>
      {title && <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</p>}
      <LeafletMap value={{ lat, lng }} zoom={15} className={cn("h-56")} />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <a href={directions} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-sm">
          <Navigation size={13} />
          {directionsLabel}
        </a>
        <a href={open} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
          <MapPin size={13} />
          {openLabel}
        </a>
        <span className="ml-auto font-mono text-ink-muted" dir="ltr">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
      </div>
    </div>
  );
}
