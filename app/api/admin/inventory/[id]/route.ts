import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/authz";
import { ok, fromZod, notFound, serverError } from "@/lib/api-response";
import { inventoryUpdateSchema } from "@/lib/validations/admin";
import { setVariantStock } from "@/lib/services/inventory-service";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/admin/inventory/[id] — set a variant's stock / low-stock threshold
 * / active flag (admin only). Stock is server-authoritative; the client never
 * sends prices here. Crossing a threshold raises a LOW/OUT_OF_STOCK notification.
 */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const gate = await requireAdmin();
  if (gate instanceof NextResponse) return gate;

  try {
    const parsed = inventoryUpdateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);

    const variant = await setVariantStock(params.id, parsed.data);
    return ok(variant);
  } catch (error) {
    // Prisma "record to update not found"
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return notFound("Variant not found");
    }
    console.error("[ADMIN_INVENTORY_PATCH]", error);
    return serverError("Could not update inventory.");
  }
}
