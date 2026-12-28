import type { NextRequest } from "next/server";
import { denyUnlessRole } from "@/lib/auth";
import { perAddress, takeLimits, tooManyRequests } from "@/lib/rateLimit";
import { buildReport } from "@/lib/reports/build";
import { renderPdf } from "@/lib/reports/pdf";
import { REPORT_TYPES, type ReportType } from "@/lib/reports/reportTypes";
import { answerReport, badRequest } from "@/lib/reports/respond";

/** A PDF report for the chosen type and filters. */
export async function GET(request: NextRequest) {
  const denied = await denyUnlessRole("admin");
  if (denied) return denied;
  const type = request.nextUrl.searchParams.get("type") ?? "";
  if (!Object.hasOwn(REPORT_TYPES, type)) return badRequest("Choose a report type from the list.");

  return answerReport(request, "admin/reports", async (data, { labels }) => {
    const wait = await takeLimits([perAddress(request, "report", 60, 10 * 60)]);
    if (wait) return tooManyRequests(wait);
    const now = new Date();
    const pdf = await renderPdf(await buildReport(type as ReportType, data, labels, now));
    const name = `equiskill-${REPORT_TYPES[type as ReportType].toLowerCase().replaceAll(" ", "-")}-${now.toISOString().slice(0, 10)}.pdf`;
    return new Response(pdf, {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"` },
    });
  });
}
