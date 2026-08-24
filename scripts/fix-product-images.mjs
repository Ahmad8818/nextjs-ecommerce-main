// Dev-only: repair any product whose image points at an unconfigured host
// (e.g. an old picsum.photos test seed) — next/image rejects those and the
// storefront ProductCard throws. Replaces with a Cloudinary demo image.
//   npx dotenv -e .env.local -- node scripts/fix-product-images.mjs
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const GOOD = "https://res.cloudinary.com/demo/image/upload/sample.jpg";
const BAD_HOSTS = ["picsum.photos", "via.placeholder.com", "placehold.co"];

async function main() {
  const products = await db.product.findMany({
    select: { id: true, title: true, imageURLs: true },
  });
  let fixed = 0;
  for (const p of products) {
    const urls = p.imageURLs ?? [];
    const hasBad = urls.some((u) => BAD_HOSTS.some((h) => (u ?? "").includes(h)));
    if (!hasBad) continue;
    const repaired = urls.map((u) =>
      BAD_HOSTS.some((h) => (u ?? "").includes(h)) ? GOOD : u
    );
    await db.product.update({ where: { id: p.id }, data: { imageURLs: repaired } });
    console.log(`✓ fixed ${p.title} (${p.id}): ${urls.join(", ")} → ${repaired.join(", ")}`);
    fixed++;
  }
  console.log(fixed === 0 ? "• no products needed fixing" : `Done — fixed ${fixed} product(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
