// One-time legacy data conversion. Run before `prisma db push` after replacing
// STRIPE in the Prisma enum, so existing orders remain readable.
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const result = await db.$runCommandRaw({
    update: "PaymentMethod",
    updates: [
      {
        q: { $or: [{ type: "STRIPE" }, { name: "Credit / Debit Card" }] },
        u: {
          $set: {
            type: "COD",
            name: "Cash on Delivery",
            instructions: "Pay cash upon delivery. No upfront payment required.",
            accountTitle: null,
            accountNumber: null,
            qrUrl: null,
            qrPublicId: null,
          },
        },
        multi: true,
      },
    ],
  });
  const orders = await db.$runCommandRaw({
    update: "Order",
    updates: [
      { q: { paymentMethodType: "STRIPE" }, u: { $set: { paymentMethodType: "COD" } }, multi: true },
    ],
  });
  const payments = await db.$runCommandRaw({
    update: "Payment",
    updates: [{ q: { method: "STRIPE" }, u: { $set: { method: "COD" } }, multi: true }],
  });

  console.log("Legacy Stripe to COD conversion complete.");
  console.log({ paymentMethods: result, orders, payments });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());