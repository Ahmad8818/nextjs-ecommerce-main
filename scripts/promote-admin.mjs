// Dev-only: promote the Phase 3 test user to ADMIN so the Phase 4 admin
// operations surface can be exercised in the browser. Idempotent.
//   npx dotenv -e .env.local -- node scripts/promote-admin.mjs
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const EMAIL = "phase3.tester@example.com";

async function main() {
  const user = await db.user.findFirst({ where: { email: EMAIL } });
  if (!user) {
    console.error(`✗ user not found: ${EMAIL}`);
    process.exit(1);
  }
  if (user.role === "ADMIN") {
    console.log(`• already ADMIN: ${EMAIL} (${user.id})`);
  } else {
    await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
    console.log(`✓ promoted to ADMIN: ${EMAIL} (${user.id})`);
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
