import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { NextResponse } from "next/server";

/**
 * Admin-only: list all orders. Customer-facing, user-scoped order APIs are
 * introduced in Phase 3. Gating this with requireAdmin() closes the prior IDOR
 * (any logged-in user could read every order).
 */
export async function GET(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const orders = await db.order.findMany({
      include: {
        orderItems: {
          include: {
            product: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(orders);
  } catch (error) {
    console.error("[ORDERS_GET]", error);
    return NextResponse.json({ error: "Error getting orders." }, { status: 500 });
  }
}
