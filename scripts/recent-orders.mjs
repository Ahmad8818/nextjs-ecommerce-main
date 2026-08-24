// Dev-only: list the most recent orders with status + return status.
//   npx dotenv -e .env.local -- node scripts/recent-orders.mjs
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
async function main() {
  const rows = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    take: 6,
    include: { returnRequest: true, payment: true },
  });
  for (const o of rows) {
    console.log({
      orderNumber: o.orderNumber ?? `(legacy ${o.id.slice(-8)})`,
      id: o.id,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      returnStatus: o.returnRequest?.status ?? null,
      createdAt: o.createdAt.toISOString(),
    });
  }
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
