"use client";

import { useState } from "react";
import { Crosshair, Loader2, MapPin, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { LeafletMap, type LatLng } from "./LeafletMap";

export function LocationPicker({
  value,
  onChange,
}: {
  value: LatLng | null;
  onChange: (v: LatLng | null) => void;
}) {
  const { t } = useCart();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function locate() {
    setError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError(t.checkout.locationError);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange({ lat: Number(pos.coords.latitude.toFixed(6)), lng: Number(pos.coords.longitude.toFixed(6)) });
      },
      () => {
        setLocating(false);
        setError(t.checkout.locationError);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="label mb-0">{t.checkout.pinTitle}</span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={locate} disabled={locating} className="btn btn-soft btn-sm">
            {locating ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
            {locating ? t.checkout.locating : t.checkout.useMyLocation}
          </button>
          {value && (
            <button type="button" onClick={() => onChange(null)} className="btn btn-ghost btn-sm text-rose-700">
              <X size={14} />
              {t.checkout.removePin}
            </button>
          )}
        </div>
      </div>
      <LeafletMap value={value} onChange={onChange} className="h-56 sm:h-64" />
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        {value ? (
          <span className="inline-flex items-center gap-1 font-medium text-forest-800">
            <MapPin size={13} />
            {t.checkout.locationPinned}:{" "}
            <span className="font-mono" dir="ltr">
              {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
            </span>
          </span>
        ) : (
          <span className="text-ink-muted">{t.checkout.pinHint}</span>
        )}
        {error && (
          <span className="font-medium text-rose-700" role="alert">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
