// Dev-only: seed ONE category + product + active in-stock variant so the
// Phase 3 checkout flow can be exercised end-to-end against a live DB.
// Idempotent (skips rows that already exist). Prints the variantId to drop
// into the browser cart. Remove the product via the admin panel when done.
//
//   npx dotenv -e .env.local -- node scripts/seed-test-product.mjs
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const CATEGORY_NAME = "Test Apparel";
const PRODUCT_TITLE = "Phase 3 Test Tee";
const SKU = "PH3-TEE-BLK-M";
// Use a real Cloudinary-hosted image (res.cloudinary.com is allowlisted in
// next.config.js). Do NOT use picsum/other hosts — next/image will reject them.
const IMAGE = "https://res.cloudinary.com/demo/image/upload/sample.jpg";

async function main() {
  // 1) Category (billboard-independent, Phase 2 shape)
  let category = await db.category.findFirst({ where: { category: CATEGORY_NAME } });
  if (!category) {
    category = await db.category.create({
      data: {
        category: CATEGORY_NAME,
        slug: "test-apparel",
        active: true,
        sortOrder: 1,
      },
    });
    console.log(`✓ created category: ${CATEGORY_NAME} (${category.id})`);
  } else {
    console.log(`• category exists: ${CATEGORY_NAME} (${category.id})`);
  }

  // 2) Product + one real variant
  let product = await db.product.findFirst({
    where: { title: PRODUCT_TITLE },
    include: { variants: true },
  });
  if (!product) {
    product = await db.product.create({
      data: {
        title: PRODUCT_TITLE,
        description:
          "A soft cotton tee seeded for Phase 3 checkout testing. Safe to delete.",
        price: 2500,
        finalPrice: 0,
        featured: true,
        active: true,
        slug: "phase-3-test-tee",
        category: CATEGORY_NAME,
        categoryId: category.id,
        imageURLs: [IMAGE],
        imagePublicIds: [],
        variants: {
          create: [
            {
              sizeName: "M",
              color: "Black",
              sku: SKU,
              price: 2500,
              stockQuantity: 50,
              reservedQuantity: 0,
              lowStockThreshold: 5,
              active: true,
            },
          ],
        },
      },
      include: { variants: true },
    });
    console.log(`✓ created product: ${PRODUCT_TITLE} (${product.id})`);
  } else {
    console.log(`• product exists: ${PRODUCT_TITLE} (${product.id})`);
    // Repair the image if it points at an unconfigured host (e.g. an older
    // picsum seed) so next/image can render it on the storefront.
    if (product.imageURLs?.[0] !== IMAGE) {
      product = await db.product.update({
        where: { id: product.id },
        data: { imageURLs: [IMAGE] },
        include: { variants: true },
      });
      console.log(`  ↳ updated image → ${IMAGE}`);
    }
  }

  const variant = product.variants[0];
  console.log("\n─── Use this in the cart ───");
  console.log(
    JSON.stringify(
      {
        productId: product.id,
        variantId: variant.id,
        sku: variant.sku,
        price: variant.price,
        stockQuantity: variant.stockQuantity,
        reservedQuantity: variant.reservedQuantity,
        image: IMAGE,
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
