import { NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import {
  ok,
  badRequest,
  fromZod,
  serverError,
  tooManyRequests,
} from "@/lib/api-response";
import { rateLimit } from "@/lib/rate-limit";
import { checkoutCreateSchema } from "@/lib/validations/checkout";
import type { AddressInput } from "@/lib/validations/checkout";
import { getAddress, createAddress } from "@/lib/services/address-service";
import {
  getEnabledPaymentMethod,
  isManualMethod,
} from "@/lib/services/payment-service";
import { createOrder, transitionOrder, CheckoutError } from "@/lib/services/order-service";
import { createNotification } from "@/lib/services/notification-service";

export const dynamic = "force-dynamic";

/**
 * POST /api/checkout — place an order (server-authoritative).
 *
 * Uses server-authoritative pricing and authenticated order creation. Now:
 *  - auth required; rate-limited; idempotent (idempotencyKey).
 *  - the client sends ONLY variantId+quantity, an address (saved or one-time),
 *    and the chosen payment method. All money is computed on the server.
 *  - stock is reserved atomically; COD orders are confirmed immediately,
 *    while transfer methods create a PENDING order awaiting proof + verification.
 */
export async function POST(req: Request) {
  const auth = await requireUser();
  if (auth instanceof NextResponse) return auth;

  const limit = rateLimit(`checkout:${auth.id}`, 10, 60_000);
  if (!limit.success) return tooManyRequests();

  try {
    const parsed = checkoutCreateSchema.safeParse(await req.json());
    if (!parsed.success) return fromZod(parsed.error);
    const data = parsed.data;

    // 1. Resolve the shipping address (owned saved address, or a one-time one).
    //    Persisting a one-time address to the address book is DEFERRED until
    //    after createOrder confirms this is a fresh (non-reused) order, so an
    //    idempotent double-submit does not create duplicate saved addresses.
    let shippingAddress: AddressInput;
    let saveOneTimeAddress = false;
    if (data.addressId) {
      const saved = await getAddress(auth.id, data.addressId);
      if (!saved) return badRequest("Selected address was not found.");
      shippingAddress = {
        fullName: saved.fullName,
        phone: saved.phone,
        country: saved.country,
        city: saved.city,
        area: saved.area,
        addressLine: saved.addressLine,
        postalCode: saved.postalCode,
        isDefault: saved.isDefault,
      };
    } else if (data.address) {
      shippingAddress = data.address;
      saveOneTimeAddress = Boolean(data.saveAddress);
    } else {
      return badRequest("A shipping address is required.");
    }

    // 2. Resolve + validate the payment method (must be enabled).
    const method = await getEnabledPaymentMethod(data.paymentMethodId);
    if (!method) return badRequest("That payment method is not available.");

    // 3. Manual methods require payer identity up front (Payment Rules).
    if (isManualMethod(method.type)) {
      if (!data.payerName || !data.payerPhone) {
        return badRequest("Payer name and phone are required for this method.");
      }
    }

    // 4. Create the order (idempotent, server-priced, stock reserved).
    const order = await createOrder({
      userId: auth.id,
      customer: { name: auth.name, email: auth.email, phone: auth.phone },
      items: data.items,
      shippingAddress,
      paymentMethod: { id: method.id, type: method.type, name: method.name },
      idempotencyKey: data.idempotencyKey,
      payer: isManualMethod(method.type)
        ? {
            name: data.payerName,
            phone: data.payerPhone,
            reference: data.reference,
          }
        : undefined,
    });

    // 5. Persist a one-time address to the book ONLY for a freshly created
    //    order — never on an idempotent replay (which would duplicate it).
    if (saveOneTimeAddress && data.address && !order.reused) {
      await createAddress(auth.id, data.address).catch(() => null);
    }

    // 5b. Notify admin of the new order (deduped; bell UI in Phase 4).
    if (!order.reused) {
      await createNotification({
        type: "NEW_ORDER",
        title: "New order placed",
        message: `Order ${order.orderNumber} • ${order.currency} ${order.totalAmount}`,
        link: `/admin/orders`,
        entityId: order.id,
      });
    }

    // COD is accepted immediately; stock is committed by the state transition.
    if (method.type === "COD" && !order.reused) {
      await transitionOrder(order.id, {
        status: "CONFIRMED",
        message: "Cash on Delivery order confirmed",
        changedBy: auth.id,
      });
    }

    // Transfer methods remain PENDING; client may submit proof after placement.
    if (method.type !== "COD" && !order.reused) {
      await createNotification({
        type: "PAYMENT_PENDING",
        title: "Payment pending",
        message: `Order ${order.orderNumber} awaits payment verification`,
        link: `/admin/orders`,
        entityId: order.id,
      });
    }
    return ok({
      orderId: order.id,
      orderNumber: order.orderNumber,
      method: method.type,
      manual: method.type !== "COD",
      redirectUrl: null,
    });
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status }
      );
    }
    console.error("[CHECKOUT_POST]", error);
    return serverError("Could not place your order. Please try again.");
  }
}
