// Idempotent seed for Phase 3 checkout dependencies: payment methods + a
// default delivery charge. Safe to run repeatedly (skips rows that exist).
//
//   npm run seed
//
// Full admin CRUD for these arrives in Phase 4; this just makes checkout
// exercisable end-to-end. Gateway credentials (paymentId/merchantId) are left
// blank on purpose — fill them from the admin panel, never commit real ones.
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const PAYMENT_METHODS = [
  {
    name: "Credit / Debit Card",
    type: "STRIPE",
    enabled: true,
    sortOrder: 1,
    instructions: "Pay securely by card. You'll be redirected to complete payment.",
  },
  {
    name: "Bank Transfer",
    type: "BANK_TRANSFER",
    enabled: true,
    sortOrder: 2,
    accountTitle: "Your Store (Pvt) Ltd",
    accountNumber: "PK00XXXX0000000000000000",
    instructions:
      "Transfer the exact total to the account above, then upload your receipt. We verify manually.",
  },
  {
    name: "JazzCash",
    type: "JAZZCASH",
    enabled: true,
    sortOrder: 3,
    accountTitle: "Your Store",
    accountNumber: "03000000000",
    instructions:
      "Send the total via JazzCash to the number above, then submit the payer name, phone and receipt.",
  },
  {
    name: "Easypaisa",
    type: "EASYPAISA",
    enabled: true,
    sortOrder: 4,
    accountTitle: "Your Store",
    accountNumber: "03000000000",
    instructions:
      "Send the total via Easypaisa to the number above, then submit the payer name, phone and receipt.",
  },
];

const DELIVERY_CHARGES = [
  { country: "Pakistan", city: null, charge: 250, isDefault: true, active: true },
  { country: "Pakistan", city: "Karachi", charge: 150, isDefault: false, active: true },
];

async function main() {
  for (const m of PAYMENT_METHODS) {
    const existing = await db.paymentMethod.findFirst({ where: { name: m.name } });
    if (existing) {
      console.log(`• payment method exists: ${m.name}`);
      continue;
    }
    await db.paymentMethod.create({ data: m });
    console.log(`✓ created payment method: ${m.name}`);
  }

  for (const d of DELIVERY_CHARGES) {
    const existing = await db.deliveryCharge.findFirst({
      where: { country: d.country, city: d.city },
    });
    if (existing) {
      console.log(`• delivery charge exists: ${d.country}${d.city ? ` / ${d.city}` : ""}`);
      continue;
    }
    await db.deliveryCharge.create({ data: d });
    console.log(`✓ created delivery charge: ${d.country}${d.city ? ` / ${d.city}` : ""}`);
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
