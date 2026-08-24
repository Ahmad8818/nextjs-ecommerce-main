// Dev-only: one-off reconcile — sync any ReturnRequest whose order already
// moved to a return-lifecycle state (data written before order-service synced
// ReturnRequest.status). Safe/idempotent; matches the RETURN_STATUS_SYNC map.
//   npx dotenv -e .env.local -- node scripts/reconcile-returns.mjs
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const MAP = { RETURN_APPROVED: "APPROVED", RETURN_REJECTED: "REJECTED", REFUNDED: "REFUNDED" };

async function main() {
  const orders = await db.order.findMany({
    where: { orderStatus: { in: Object.keys(MAP) } },
    include: { returnRequest: true },
  });
  let fixed = 0;
  for (const o of orders) {
    if (!o.returnRequest) continue;
    const target = MAP[o.orderStatus];
    if (o.returnRequest.status === target) continue;
    await db.returnRequest.update({ where: { id: o.returnRequest.id }, data: { status: target } });
    console.log(`✓ ${o.orderNumber}: return ${o.returnRequest.status} → ${target}`);
    fixed++;
  }
  console.log(fixed === 0 ? "• all return records already in sync" : `Done — reconciled ${fixed}.`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
