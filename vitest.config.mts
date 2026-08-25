import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Unit-test config. Tests target the PURE business logic (money math, pricing
// precedence, order state machine) — the "server is the source of truth for
// price / no arbitrary status transitions" rules (Security + Order Rules).
// No DB, no network: `@/lib/db` is mocked in tests that touch a db-importing
// module, so the Prisma engine is never constructed.
//
// Authored as `.mts` (ESM) so Vite loads it natively without the
// "ESM syntax in a file loaded as CommonJS" deprecation warning.
const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    // Mirror the tsconfig "@/*" path alias so imports resolve the same as in app code.
    alias: [{ find: /^@\//, replacement: `${root}/` }],
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    clearMocks: true,
  },
});
