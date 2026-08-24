import Stripe from "stripe";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { transitionOrder } from "@/lib/services/order-service";
import { createNotification } from "@/lib/services/notification-service";

export const dynamic = "force-dynamic";

/**
 * Stripe webhook — the AUTHORITATIVE payment confirmation (Payment Rules).
 * Never trust the success URL. This handler:
 *   - verifies the signature (STRIPE_WEBHOOK_SECRET must be a real whsec_… — MR-5),
 *   - is IDEMPOTENT (safe on retries/replays: already-settled orders are skipped),
 *   - commits reserved stock on payment (via transitionOrder → PAYMENT_VERIFIED),
 *   - releases stock on expiry/failure (→ PAYMENT_FAILED).
 */
export async function POST(req: Request) {
  const body = await req.text();
  const signature = headers().get("Stripe-Signature");
  if (!signature) {
    return new NextResponse("Missing Stripe-Signature", { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid signature";
    return new NextResponse(`Webhook Error: ${message}`, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderId = session.metadata?.orderId;
        if (!orderId) break;

        const order = await db.order.findUnique({
          where: { id: orderId },
          include: { payment: true },
        });
        if (!order) break;

        // Idempotency guard — already settled (retry/replay): do nothing.
        if (order.paymentStatus === "PAID" || order.payment?.status === "PAID") {
          break;
        }

        await db.payment.update({
          where: { orderId },
          data: {
            status: "PAID",
            stripePaymentIntentId:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent?.id,
            verifiedAt: new Date(),
          },
        });

        await transitionOrder(orderId, {
          status: "PAYMENT_VERIFIED",
          paymentStatus: "PAID",
          message: "Payment received via Stripe",
          changedBy: "SYSTEM",
        });

        await createNotification({
          type: "PAYMENT_VERIFIED",
          title: "Payment received",
          message: `Order ${order.orderNumber} paid via Stripe`,
          link: "/admin/orders",
          entityId: order.id,
        });
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        const orderId = session.metadata?.orderId;
        if (!orderId) break;

        const order = await db.order.findUnique({ where: { id: orderId } });
        if (!order) break;
        if (order.paymentStatus === "PAID") break; // already paid; ignore

        // Release the reservation (only if still awaiting payment).
        if (
          order.orderStatus === "PENDING" ||
          order.orderStatus === "PAYMENT_PENDING"
        ) {
          await transitionOrder(orderId, {
            status: "PAYMENT_FAILED",
            paymentStatus: "FAILED",
            message: "Stripe checkout session expired",
            changedBy: "SYSTEM",
          });
        }
        break;
      }

      default:
        // Unhandled event types are acknowledged (Stripe requires a 2xx).
        break;
    }
  } catch (error) {
    console.error("[STRIPE_WEBHOOK]", error);
    // Return 500 so Stripe retries transient failures.
    return new NextResponse("Webhook handler error", { status: 500 });
  }

  return new NextResponse(null, { status: 200 });
}
