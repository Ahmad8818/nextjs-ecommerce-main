import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { ok, fromZod, serverError } from "@/lib/api-response";
import { checkoutPreviewSchema } from "@/lib/validations/checkout";
import { priceCart, quoteCheckout } from "@/lib/services/checkout-service";
import { getAddress } from "@/lib/services/address-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/checkout/preview — server-authoritative quote for the cart.
 * The client sends only { items, addressId? | region? }. Every price, discount,
 * delivery charge and total is computed here (Security Rules). Delivery is
 * resolved once a destination (saved address or region) is known.
 */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const parsed = checkoutPreviewSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const { items, addressId, region } = parsed.data;

    // Resolve a delivery region from the saved address (owned) or the raw region.
    let resolvedRegion: { country: string; city?: string | null } | null = null;
    if (addressId) {
      const address = await getAddress(auth.id, addressId);
      if (address) resolvedRegion = { country: address.country, city: address.city };
    } else if (region) {
      resolvedRegion = { country: region.country, city: region.city };
    }

    if (!resolvedRegion) {
      // No destination yet — price goods only; delivery computed after address.
      const cart = await priceCart(items);
      return ok({
        ...cart,
        deliveryCharge: null,
        deliveryConfigured: false,
        total: cart.subtotal,
        needsAddress: true,
      });
    }

    const quote = await quoteCheckout(items, resolvedRegion);
    return ok({ ...quote, needsAddress: false });
  } catch (error) {
    console.error("[CHECKOUT_PREVIEW]", error);
    return serverError("Could not calculate your order");
  }
}
