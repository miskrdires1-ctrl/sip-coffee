import "server-only";
import { prisma } from "./prisma";

// sharp's native binary cannot run on Cloudflare Workers, so images are resized to JPEG
// in the browser (see ImageUpload.tsx) and the server stores the validated bytes as-is.
export const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

function startsWith(buf: Uint8Array, sig: number[]): boolean {
  if (buf.length < sig.length) return false;
  return sig.every((v, i) => buf[i] === v);
}

function looksLikeImage(buf: Uint8Array, mime: string): boolean {
  switch (mime) {
    case "image/jpeg":
      return startsWith(buf, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/gif":
      return startsWith(buf, [0x47, 0x49, 0x46, 0x38]);
    case "image/webp":
      return startsWith(buf, [0x52, 0x49, 0x46, 0x46]) && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50;
    case "image/avif":
      return buf.length > 12 && buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70;
    default:
      return false;
  }
}

/** Stores an uploaded image in Postgres and returns its public URL. */
export async function saveImage(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) throw new Error("UNSUPPORTED_IMAGE");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("IMAGE_TOO_LARGE");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength === 0 || !looksLikeImage(bytes, file.type)) throw new Error("UNSUPPORTED_IMAGE");
  const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(0, 120) || "image";
  const asset = await prisma.mediaAsset.create({
    data: {
      filename: safeName,
      mimeType: file.type,
      size: bytes.byteLength,
      data: bytes,
    },
  });
  return `/api/media/${asset.id}`;
}
