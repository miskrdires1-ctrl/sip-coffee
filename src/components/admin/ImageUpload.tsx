"use client";

import { useRef, useState } from "react";
import { ImagePlus, Link2, Loader2, X } from "lucide-react";
import { uploadImageAction } from "@/app/admin/(dash)/actions";
import { cn } from "@/lib/utils";

const MAX_SIDE = 1600;
const MAX_BYTES = 8 * 1024 * 1024;

/** Resizes large photos to a JPEG in the browser (the server no longer runs sharp). */
async function prepareImage(file: File): Promise<File> {
  if (file.type === "image/gif" || file.type === "image/avif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) return file;
    if (scale === 1 && blob.size >= file.size && file.type === "image/jpeg") return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function ImageUpload({
  value,
  onChange,
  label = "Image",
  hint,
  aspect = "wide",
  maxWidth,
}: {
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  label?: string;
  hint?: string;
  aspect?: "wide" | "square";
  maxWidth?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showUrl, setShowUrl] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      const prepared = await prepareImage(file);
      if (prepared.size > MAX_BYTES) {
        setErr("That image is larger than 8 MB. Choose a smaller photo.");
        return;
      }
      const fd = new FormData();
      fd.set("file", prepared);
      if (maxWidth) fd.set("maxWidth", String(maxWidth));
      const res = await uploadImageAction(fd);
      if (res.ok) onChange(res.url);
      else setErr(res.error);
    } catch {
      setErr("Upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium text-ink">{label}</span>
        <button
          type="button"
          onClick={() => setShowUrl((s) => !s)}
          className="inline-flex items-center gap-1 text-xs font-medium text-forest-700 hover:underline"
        >
          <Link2 size={12} />
          {showUrl ? "Hide URL field" : "Use image URL"}
        </button>
      </div>

      <div className="flex items-start gap-3">
        <div
          className={cn(
            "relative shrink-0 overflow-hidden rounded-xl border border-line bg-cream-100",
            aspect === "square" ? "h-20 w-20" : "h-20 w-28",
          )}
        >
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-ink-muted">
              <ImagePlus size={20} />
            </span>
          )}
          {busy && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Loader2 size={18} className="animate-spin text-forest-700" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-soft btn-sm" onClick={() => inputRef.current?.click()} disabled={busy}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
              {value ? "Replace image" : "Upload image"}
            </button>
            {value && (
              <button type="button" className="btn btn-ghost btn-sm text-rose-700" onClick={() => onChange(null)} disabled={busy}>
                <X size={14} />
                Remove
              </button>
            )}
          </div>
          {showUrl && (
            <input
              type="url"
              className="input"
              placeholder="https://… or /images/…"
              value={value ?? ""}
              onChange={(e) => onChange(e.target.value.trim() || null)}
            />
          )}
          {hint && !err && <p className="hint mt-0">{hint}</p>}
          {err && <p className="err">{err}</p>}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
    </div>
  );
}
