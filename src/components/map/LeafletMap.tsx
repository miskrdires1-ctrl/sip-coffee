"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMapInstance, Marker, LeafletMouseEvent } from "leaflet";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils";

type LeafletModule = typeof import("leaflet");

export type LatLng = { lat: number; lng: number };

const DEFAULT_CENTER: [number, number] = [9.03, 38.74];
const PIN_HTML =
  '<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#14532d;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.35)"></div>';

export function LeafletMap({
  value,
  onChange,
  zoom = 13,
  className,
}: {
  value: LatLng | null;
  onChange?: (v: LatLng) => void;
  zoom?: number;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMapInstance | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const iconRef = useRef<ReturnType<LeafletModule["divIcon"]> | null>(null);
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  function placeMarker(v: LatLng | null, mode: "fit" | "pan") {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    if (!v) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const marker = L.marker([v.lat, v.lng], {
        icon: iconRef.current ?? undefined,
        draggable: !!onChangeRef.current,
        keyboard: false,
      });
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        onChangeRef.current?.({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
      });
      marker.addTo(map);
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([v.lat, v.lng]);
    }
    const target = L.latLng(v.lat, v.lng);
    if (mode === "fit") {
      map.setView(target, Math.max(map.getZoom(), zoom), { animate: true });
    } else if (!map.getBounds().pad(0.15).contains(target)) {
      map.panTo(target, { animate: true });
    }
  }

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;

    (async () => {
      const mod = await import("leaflet");
      const L = ((mod as unknown as { default?: LeafletModule }).default ?? mod) as LeafletModule;
      if (cancelled || !containerRef.current || mapRef.current) return;
      leafletRef.current = L;
      if (!iconRef.current) {
        iconRef.current = L.divIcon({
          className: "sip-map-pin",
          html: PIN_HTML,
          iconSize: [28, 28],
          iconAnchor: [14, 28],
          popupAnchor: [0, -28],
        });
      }
      const current = valueRef.current;
      const map = L.map(containerRef.current, {
        center: current ? [current.lat, current.lng] : DEFAULT_CENTER,
        zoom: current ? zoom : Math.max(3, zoom - 3),
        scrollWheelZoom: false,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      map.on("click", (e: LeafletMouseEvent) => {
        onChangeRef.current?.({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) });
      });
      mapRef.current = map;
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(containerRef.current);
      placeMarker(current, "fit");
    })();

    return () => {
      cancelled = true;
      observer?.disconnect();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
      leafletRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    const cur = markerRef.current?.getLatLng();
    if (value && cur && Math.abs(cur.lat - value.lat) < 1e-7 && Math.abs(cur.lng - value.lng) < 1e-7) return;
    placeMarker(value, markerRef.current ? "pan" : "fit");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.lat, value?.lng]);

  return (
    <div
      ref={containerRef}
      className={cn("relative z-0 h-56 w-full overflow-hidden rounded-2xl border border-line bg-cream-100", className)}
    />
  );
}
