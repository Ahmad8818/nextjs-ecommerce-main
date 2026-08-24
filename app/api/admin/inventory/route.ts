import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { adminInventoryListQuerySchema } from "@/lib/validations/admin";
import { listInventory } from "@/lib/services/inventory-service";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/inventory — admin-only variant stock view.
 * filter=all → cursor-paginated; filter=low|out → bounded alert scan
 * (see inventory-service, AD-12). Search q matches product title / sku / colour.
 */
export async function GET(req: Request) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  const { searchParams } = new URL(req.url);
  const parsed = adminInventoryListQuerySchema.safeParse({
    cursor: searchParams.get("cursor") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    filter: searchParams.get("filter") ?? undefined,
    q: searchParams.get("q") ?? undefined,
  });
  if (!parsed.success) return fromZod(parsed.error);

  try {
    const result = await listInventory(parsed.data);
    return ok(result);
  } catch (error) {
    console.error("[ADMIN_INVENTORY_LIST]", error);
    return serverError("Could not load inventory.");
  }
}
