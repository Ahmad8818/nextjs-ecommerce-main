import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, serverError } from "@/lib/api-response";
import { getDashboardStats } from "@/lib/services/dashboard-service";

export const dynamic = "force-dynamic";

/** GET /api/admin/dashboard — headline KPIs + chart series + attention sections. */
export async function GET() {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const stats = await getDashboardStats();
    return ok(stats);
  } catch (error) {
    console.error("[ADMIN_DASHBOARD]", error);
    return serverError("Error loading dashboard");
  }
}
