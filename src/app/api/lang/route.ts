import { NextRequest, NextResponse } from "next/server";
import { LANG_COOKIE, isLang } from "@/lib/i18n";

export async function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get("to");
  const next = req.nextUrl.searchParams.get("next") || "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const res = NextResponse.redirect(new URL(safeNext, req.url));
  if (isLang(to)) {
    res.cookies.set(LANG_COOKIE, to, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }
  return res;
}
