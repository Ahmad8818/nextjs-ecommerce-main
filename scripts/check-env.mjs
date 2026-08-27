// Production environment validation. Run before deploy (or in CI) to catch
// missing/misconfigured env vars BEFORE they cause silent runtime failures.
//   npx dotenv -e .env.local -- node scripts/check-env.mjs
//   (or, on the deploy host where env is already in process.env:)
//   node scripts/check-env.mjs
//
// Exit code 0 = OK (warnings allowed); 1 = one or more errors.
//
// Groups: CORE vars are always required. FEATURE groups (Cloudinary,
// Clerk/Google, SMTP) follow "all-or-nothing" — a partially configured group is
// an ERROR (definitely a mistake); a fully-absent group is a WARNING (the
// feature is simply off). Format checks catch the classic footguns
// (e.g. an incomplete email configuration).

const env = process.env;
const errors = [];
const warnings = [];
const notes = [];

const has = (k) => typeof env[k] === "string" && env[k].trim().length > 0;
const val = (k) => (env[k] ?? "").trim();

// ── CORE (always required) ────────────────────────────────────────────────
if (!has("DATABASE_URL")) {
  errors.push("DATABASE_URL is missing (Prisma cannot connect to MongoDB).");
} else if (!/^mongodb(\+srv)?:\/\//.test(val("DATABASE_URL"))) {
  warnings.push("DATABASE_URL does not look like a MongoDB connection string (expected mongodb:// or mongodb+srv://).");
}

if (!has("AUTH_SECRET")) {
  errors.push("AUTH_SECRET is missing (session JWTs cannot be signed).");
} else if (val("AUTH_SECRET").length < 16) {
  errors.push("AUTH_SECRET is too short (need >= 16 chars for a safe signing secret).");
}

// ── Feature group helper ──────────────────────────────────────────────────
// keys: all env vars in the group. label: human name. Returns "present" count.
function group(label, keys, { requiredInProd = true } = {}) {
  const present = keys.filter(has);
  if (present.length === 0) {
    const msg = `${label} not configured (${keys.join(", ")}).`;
    if (requiredInProd) warnings.push(`${msg} This feature will be OFF in production.`);
    else notes.push(msg);
    return 0;
  }
  if (present.length < keys.length) {
    const missing = keys.filter((k) => !has(k));
    errors.push(`${label} is partially configured — missing: ${missing.join(", ")}.`);
  }
  return present.length;
}

// ── Cloudinary (media — required for uploads) ──────────────────────────────
group("Cloudinary", ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]);

// ── Clerk (Google OAuth) ───────────────────────────────────────────────────
group("Clerk / Google OAuth", ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY"]);

// ── SMTP (email: OTP + password reset). Absent → dev console fallback. ──────
const smtpCount = group("SMTP email", ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"], { requiredInProd: false });
if (smtpCount === 0) {
  warnings.push("SMTP not set — OTP/reset emails fall back to console logging (fine for dev, NOT for production).");
}

// ── Recommended / operational ───────────────────────────────────────────────
if (!has("ADMIN_EMAILS")) {
  warnings.push("ADMIN_EMAILS not set — no email will be auto-promoted to ADMIN on signup (seed/promote an admin manually).");
}

// ── Report ──────────────────────────────────────────────────────────────────
const line = (icon, msg) => console.log(`  ${icon} ${msg}`);
console.log("\nEnvironment validation\n──────────────────────");
if (errors.length) {
  console.log("\nErrors:");
  errors.forEach((m) => line("✗", m));
}
if (warnings.length) {
  console.log("\nWarnings:");
  warnings.forEach((m) => line("⚠", m));
}
if (notes.length) {
  console.log("\nNotes:");
  notes.forEach((m) => line("·", m));
}

console.log(
  `\n${errors.length ? "✗" : "✓"} ${errors.length} error(s), ${warnings.length} warning(s), ${notes.length} note(s).\n`
);

process.exit(errors.length ? 1 : 0);
