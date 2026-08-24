// Dev-only: set a KNOWN password on the Phase 3/4 test user so admin HTTP
// routes can be exercised in the browser via a real login session. Idempotent;
// also ensures the account is ADMIN + emailVerified. Never run against prod.
//   npx dotenv -e .env.local -- node scripts/set-test-password.mjs
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
const EMAIL = "phase3.tester@example.com";
const PASSWORD = "Test1234!";

async function main() {
  const user = await db.user.findFirst({ where: { email: EMAIL } });
  if (!user) {
    console.error(`✗ user not found: ${EMAIL}`);
    process.exit(1);
  }
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash, role: "ADMIN", emailVerified: true },
  });
  console.log(`✓ set password + ADMIN + verified: ${EMAIL} / ${PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
