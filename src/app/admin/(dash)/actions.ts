"use server";

import { redirect } from "next/navigation";
import { destroySession, requirePermission } from "@/lib/auth";
import { actionError } from "@/lib/admin";
import { saveImage } from "@/lib/upload";

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}

export type UploadResult = { ok: true; url: string } | { ok: false; error: string };

export async function uploadImageAction(formData: FormData): Promise<UploadResult> {
  try {
    await requirePermission();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose an image file first." };
    const url = await saveImage(file);
    return { ok: true, url };
  } catch (e) {
    return actionError(e);
  }
}
