// Dev-only: dump an order's status/payment + its variants' stock so we can
// verify transitions commit/release stock correctly.
//   npx dotenv -e .env.local -- node scripts/check-order.mjs ORD-20260823-0003
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const arg = process.argv[2];

async function main() {
  if (!arg) {
    console.error("usage: node scripts/check-order.mjs <orderNumber|orderId>");
    process.exit(1);
  }
  const order = await db.order.findFirst({
    where: { OR: [{ orderNumber: arg }, { id: arg }] },
    include: {
      payment: true,
      orderItems: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      returnRequest: true,
    },
  });
  if (!order) {
    console.error(`✗ order not found: ${arg}`);
    process.exit(1);
  }
  console.log("── Order ─────────────────────────────");
  console.log({
    orderNumber: order.orderNumber,
    id: order.id,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    isPaid: order.isPaid,
    subtotal: order.subtotal,
    deliveryCharge: order.deliveryCharge,
    totalAmount: order.totalAmount,
  });
  console.log("── Payment ───────────────────────────");
  console.log(
    order.payment
      ? { status: order.payment.status, method: order.payment.methodType, payer: order.payment.payerName }
      : "none"
  );
  console.log("── Timeline ──────────────────────────");
  for (const h of order.statusHistory) {
    console.log(`  ${h.createdAt.toISOString()}  ${h.status}${h.message ? ` — ${h.message}` : ""}`);
  }
  console.log("── Variants referenced by items ──────");
  const variantIds = [...new Set(order.orderItems.map((i) => i.variantId).filter(Boolean))];
  for (const vId of variantIds) {
    const v = await db.productVariant.findUnique({ where: { id: vId } });
    if (v) {
      console.log(`  ${v.sku ?? v.id}: stockQuantity=${v.stockQuantity} reservedQuantity=${v.reservedQuantity}`);
    } else {
      console.log(`  ${vId}: (no variant row — synthetic/legacy)`);
    }
  }
  if (order.returnRequest) {
    console.log("── Return ────────────────────────────");
    console.log({ status: order.returnRequest.status, reason: order.returnRequest.reason });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
