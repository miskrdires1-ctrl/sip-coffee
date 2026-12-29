import { getAdminSession, hasPermission } from "@/lib/auth";
import { buildReport, reportFilename, reportToCsv, reportToXlsx, resolveRange } from "@/lib/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getAdminSession();
  if (!session) return Response.json({ ok: false, error: "Please sign in to continue." }, { status: 401 });
  if (!hasPermission(session, "reports")) return Response.json({ ok: false, error: "You do not have permission to export reports." }, { status: 403 });

  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const range = resolveRange({
    period: url.searchParams.get("period") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined,
  });

  const data = await buildReport(range);
  const filename = reportFilename(data, format);
  const headers = {
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
  };

  if (format === "xlsx") {
    const buf = reportToXlsx(data);
    return new Response(new Uint8Array(buf), {
      headers: { ...headers, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
    });
  }

  const csv = "\uFEFF" + reportToCsv(data);
  return new Response(csv, { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
}
