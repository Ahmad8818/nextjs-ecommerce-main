import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  getLiveDeals,
  dealsForProduct,
  splitDeals,
} from "@/lib/services/deal-service";
import {
  normalizeVariant,
  summarizePricing,
  aggregateStock,
  buildDealBadges,
  type NormalizedVariant,
  type DealBadge,
  type StockStatus,
  type RawVariant,
  groupColors,
  propagateColorFields,
  type StoreColor,
  type StoreColorSize,
} from "@/lib/services/pricing";
import type { ProductListQuery } from "@/lib/validations/catalog";

/**
 * Product read/write service. Owns catalog business logic so route handlers
 * stay thin (route → zod → service → db). Central responsibilities:
 *  - Normalize products into a client-safe shape with SERVER-computed pricing
 *    and stock (never trust the client — Security Rules).
 *  - Legacy products with no ProductVariant rows are represented by a single
 *    synthetic "default" variant derived from base price, so the store works
 *    without a data backfill (AD-4 / AD-9).
 *  - Cursor-based listing for infinite loading (Performance Rules).
 */

// Legacy simple products (no variants, no stock tracking) are treated as
// available. Real inventory is enforced on variant-backed products.
const LEGACY_STOCK_SENTINEL = 999;

export interface StoreVariant extends NormalizedVariant {}

export { groupColors, propagateColorFields };
export type { StoreColor, StoreColorSize };
export interface StoreProduct {
  id: string;
  title: string;
  description: string;
  slug: string | null;
  category: string;
  categoryId: string;
  featured: boolean;
  active: boolean;
  image: string | null;
  imageURLs: string[];
  price: number; // original price at the cheapest variant
  effectivePrice: number; // cheapest effective price
  maxEffectivePrice: number;
  onSale: boolean;
  discountPercent: number | null;
  priceRange: { min: number; max: number };
  badges: DealBadge[];
  hasVariants: boolean;
  variants: StoreVariant[];
  colors: StoreColor[];
  totalStock: number;
  stockStatus: StockStatus;
  createdAt: string;
}

export interface ProductListResult {
  items: StoreProduct[];
  nextCursor: string | null;
  hasMore: boolean;
}

type DbProductWithVariants = Prisma.ProductGetPayload<{ include: { variants: true } }>;

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "item"
  );
}

/** Build the variant list — real rows, or a single synthetic default. */
function rawVariantsFor(product: DbProductWithVariants): RawVariant[] {
  const variants = product.variants ?? [];
  if (variants.length > 0) {
    return variants.map((v) => ({
      id: v.id,
      sizeId: v.sizeId,
      sizeName: v.sizeName,
      color: v.color,
      colorHex: v.colorHex ?? null,
      colorImage: v.colorImage ?? null,
      sku: v.sku,
      price: v.price,
      weightKg: v.weightKg ?? null,
      stockQuantity: v.stockQuantity,
      reservedQuantity: v.reservedQuantity,
      lowStockThreshold: v.lowStockThreshold,
      active: v.active,
      isSynthetic: false,
    }));
  }
  return [
    {
      id: `default-${product.id}`,
      sizeId: null,
      sizeName: null,
      color: null,
      sku: `DEFAULT-${product.id}`,
      price: product.price,
      weightKg: 0.5,
      stockQuantity: LEGACY_STOCK_SENTINEL,
      reservedQuantity: 0,
      lowStockThreshold: 5,
      active: product.active !== false,
      isSynthetic: true,
    },
  ];
}

/** Normalize a DB product (+ live deals) into the client-safe StoreProduct. */
export function normalizeProduct(
  product: DbProductWithVariants,
  liveDeals: Awaited<ReturnType<typeof getLiveDeals>>
): StoreProduct {
  const applicable = dealsForProduct(liveDeals, {
    id: product.id,
    categoryId: product.categoryId,
  });
  const { priceDeals } = splitDeals(applicable);
  const productDiscountPercent = product.discount ?? 0;

  const opts = { priceDeals, productDiscountPercent };
  const variants = rawVariantsFor(product).map((rv) => normalizeVariant(rv, opts));

  const pricing = summarizePricing(variants);
  const stock = aggregateStock(variants);
  const badges = buildDealBadges(applicable, productDiscountPercent);

  return {
    id: product.id,
    title: product.title,
    description: product.description,
    slug: product.slug ?? null,
    category: product.category,
    categoryId: product.categoryId,
    featured: product.featured,
    active: product.active !== false,
    image: product.imageURLs?.[0] ?? null,
    imageURLs: product.imageURLs ?? [],
    price: pricing.originalPrice,
    effectivePrice: pricing.effectivePrice,
    maxEffectivePrice: pricing.maxEffectivePrice,
    onSale: pricing.onSale,
    discountPercent: pricing.discountPercent,
    priceRange: pricing.priceRange,
    badges,
    hasVariants: (product.variants?.length ?? 0) > 0,
    variants,
    colors: groupColors(variants, product.imageURLs?.[0] ?? null),
    totalStock: stock.totalStock,
    stockStatus: stock.stockStatus,
    createdAt: product.createdAt.toISOString(),
  };
}

// ── Listing (cursor pagination + filters) ─────────────────────────────
function activeFilter(): Prisma.ProductWhereInput {
  // Treat legacy docs (active == null) as active.
  return { OR: [{ active: true }, { active: null }] };
}

type ProductCursor = {
  sort: "latest-arrivals" | "price-low-to-high" | "price-high-to-low";
  id: string;
  price: number;
};

function encodeProductCursor(cursor: ProductCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeProductCursor(value: string | undefined): ProductCursor | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (
      parsed &&
      typeof parsed.id === "string" &&
      typeof parsed.price === "number" &&
      ["latest-arrivals", "price-low-to-high", "price-high-to-low"].includes(parsed.sort)
    ) {
      return parsed as ProductCursor;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolve the product-id constraint for "deals only" browsing. Returns
 * undefined when a store-wide deal is live (no restriction), or a where clause
 * matching products targeted by live product/category deals.
 */
async function dealsOnlyConstraint(): Promise<Prisma.ProductWhereInput | undefined | null> {
  const deals = await getLiveDeals();
  if (deals.length === 0) return null; // no live deals → match nothing
  let storeWide = false;
  const productIds: string[] = [];
  const categoryIds: string[] = [];
  deals.forEach((d) => {
    if (d.targetType === "STORE") storeWide = true;
    else if (d.targetType === "PRODUCT") productIds.push(...d.productIds);
    else if (d.targetType === "CATEGORY") categoryIds.push(...d.categoryIds);
  });
  if (storeWide) return undefined; // everything qualifies
  return { OR: [{ id: { in: productIds } }, { categoryId: { in: categoryIds } }] };
}

export async function listProducts(
  query: ProductListQuery,
  opts: { includeInactive?: boolean } = {}
): Promise<ProductListResult> {
  const { cursor, limit, category, q, sort, minPrice, maxPrice, featured, dealsOnly } =
    query;

  const and: Prisma.ProductWhereInput[] = [];
  if (!opts.includeInactive) and.push(activeFilter());
  if (category) and.push({ category: { equals: category, mode: "insensitive" } });
  if (featured !== undefined) and.push({ featured });
  if (q) {
    and.push({
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    and.push({
      price: {
        ...(minPrice !== undefined ? { gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
      },
    });
  }
  if (dealsOnly) {
    const constraint = await dealsOnlyConstraint();
    if (constraint === null) return { items: [], nextCursor: null, hasMore: false };
    if (constraint) and.push(constraint);
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    sort === "price-low-to-high"
      ? [{ price: "asc" }, { id: "desc" }]
      : sort === "price-high-to-low"
        ? [{ price: "desc" }, { id: "desc" }]
        : [{ id: "desc" }];

  const effectiveSort = sort ?? "latest-arrivals";
  const decodedCursor = decodeProductCursor(cursor);
  if (decodedCursor && decodedCursor.sort === effectiveSort) {
    and.push(
      effectiveSort === "price-low-to-high"
        ? {
            OR: [
              { price: { gt: decodedCursor.price } },
              { AND: [{ price: decodedCursor.price }, { id: { lt: decodedCursor.id } }] },
            ],
          }
        : effectiveSort === "price-high-to-low"
          ? {
              OR: [
                { price: { lt: decodedCursor.price } },
                { AND: [{ price: decodedCursor.price }, { id: { lt: decodedCursor.id } }] },
              ],
            }
          : { id: { lt: decodedCursor.id } }
    );
  } else if (cursor && !decodedCursor && effectiveSort === "latest-arrivals") {
    // Accept cursors issued by older builds during rolling deployments.
    and.push({ id: { lt: cursor } });
  }

  const where: Prisma.ProductWhereInput = and.length ? { AND: and } : {};
  const rows = await db.product.findMany({
    where,
    orderBy,
    include: { variants: true },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const liveDeals = await getLiveDeals();
  const items = page.map((p) => normalizeProduct(p, liveDeals));
  const last = page[page.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeProductCursor({ sort: effectiveSort, id: last.id, price: last.price })
      : null;

  return { items, nextCursor, hasMore };
}

// ── Detail ────────────────────────────────────────────────────────────
export interface ProductDetail extends StoreProduct {
  /** Legacy per-category sizes (used only when the product has no variants). */
  legacySizes: { id: string; name: string }[];
}

export async function getProductDetail(id: string): Promise<ProductDetail | null> {
  const product = await db.product.findUnique({
    where: { id },
    include: { variants: true, productSizes: { include: { size: true } } },
  });
  if (!product) return null;

  const liveDeals = await getLiveDeals();
  const normalized = normalizeProduct(product, liveDeals);

  const legacySizes = (product.productSizes ?? []).map((ps) => ({
    id: ps.sizeId,
    name: ps.size?.name ?? ps.name ?? "",
  }));

  return { ...normalized, legacySizes };
}

export async function getRelatedProducts(
  product: { id: string; category: string },
  limit = 8
): Promise<StoreProduct[]> {
  const rows = await db.product.findMany({
    where: {
      AND: [
        activeFilter(),
        { category: { equals: product.category, mode: "insensitive" } },
        { id: { not: product.id } },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: { variants: true },
    take: limit,
  });
  const liveDeals = await getLiveDeals();
  return rows.map((p) => normalizeProduct(p, liveDeals));
}

// ── Search suggestions ────────────────────────────────────────────────
export async function searchSuggestions(q: string, limit: number) {
  const [products, categories] = await Promise.all([
    db.product.findMany({
      where: {
        AND: [activeFilter(), { title: { contains: q, mode: "insensitive" } }],
      },
      orderBy: { featured: "desc" },
      take: limit,
      include: { variants: true },
    }),
    db.category.findMany({
      where: { category: { contains: q, mode: "insensitive" } },
      take: 4,
    }),
  ]);

  const liveDeals = await getLiveDeals();
  return {
    products: products.map((p) => {
      const n = normalizeProduct(p, liveDeals);
      return {
        id: n.id,
        title: n.title,
        image: n.image,
        effectivePrice: n.effectivePrice,
        onSale: n.onSale,
      };
    }),
    categories: categories.map((c) => ({
      id: c.id,
      name: c.category,
      slug: c.slug ?? c.category,
    })),
  };
}

// ── Writes ────────────────────────────────────────────────────────────
export interface ProductWriteImages {
  imageURLs: string[];
  imagePublicIds: string[];
}

export interface CreateProductArgs {
  title: string;
  description: string;
  price: number;
  discount?: number;
  featured: boolean;
  active: boolean;
  category: string;
  categoryId: string;
  sizes: { id: string; name: string }[];
  variants: {
    sizeId?: string | null;
    sizeName?: string | null;
    color?: string | null;
    colorHex?: string | null;
    colorImage?: string | null;
    colorImagePublicId?: string | null;
    sku: string;
    price: number;
    weightKg: number;
    stockQuantity: number;
    lowStockThreshold: number;
    active: boolean;
  }[];
}

function finalPriceFor(price: number, discount?: number): number {
  if (!discount || discount <= 0) return 0;
  return Math.round((price - (discount / 100) * price) * 100) / 100;
}

export async function createProduct(input: CreateProductArgs, images: ProductWriteImages) {
  return db.product.create({
    data: {
      title: input.title,
      description: input.description,
      price: input.price,
      discount: input.discount,
      finalPrice: finalPriceFor(input.price, input.discount),
      featured: input.featured,
      active: input.active,
      slug: slugify(input.title),
      category: input.category,
      categoryId: input.categoryId,
      imageURLs: images.imageURLs,
      imagePublicIds: images.imagePublicIds,
      productSizes: input.sizes.length
        ? {
            create: input.sizes.map((s) => ({
              size: { connect: { id: s.id } },
              name: s.name,
            })),
          }
        : undefined,
      variants: input.variants.length
        ? {
            create: propagateColorFields(input.variants).map((v) => ({
              sizeId: v.sizeId || undefined,
              sizeName: v.sizeName || undefined,
              color: v.color || undefined,
              colorHex: v.colorHex || undefined,
              colorImage: v.colorImage || undefined,
              colorImagePublicId: v.colorImagePublicId || undefined,
              sku: v.sku,
              price: v.price,
              weightKg: v.weightKg,
              stockQuantity: v.stockQuantity,
              lowStockThreshold: v.lowStockThreshold,
              active: v.active,
            })),
          }
        : undefined,
    },
    include: { variants: true },
  });
}

export interface UpdateProductArgs {
  title?: string;
  description?: string;
  price?: number;
  discount?: number | null;
  featured?: boolean;
  active?: boolean;
  category?: string;
  categoryId?: string;
  sizes?: { id: string; name: string }[];
  variants?: {
    id?: string;
    sizeId?: string | null;
    sizeName?: string | null;
    color?: string | null;
    colorHex?: string | null;
    colorImage?: string | null;
    colorImagePublicId?: string | null;
    sku: string;
    price: number;
    weightKg: number;
    stockQuantity: number;
    lowStockThreshold: number;
    active: boolean;
  }[];
}

export async function updateProduct(
  id: string,
  input: UpdateProductArgs,
  imageURLs: string[],
  imagePublicIds: string[]
) {
  const data: Prisma.ProductUpdateInput = {};
  if (input.title !== undefined) {
    data.title = input.title;
    data.slug = slugify(input.title);
  }
  if (input.description !== undefined) data.description = input.description;
  if (input.price !== undefined) data.price = input.price;
  if (input.featured !== undefined) data.featured = input.featured;
  if (input.active !== undefined) data.active = input.active;
  if (input.category !== undefined) data.category = input.category;
  if (input.categoryId !== undefined) data.categoryId = input.categoryId;
  if (input.discount !== undefined) {
    data.discount = input.discount ?? undefined;
    const basePrice = input.price;
    if (basePrice !== undefined) {
      data.finalPrice = finalPriceFor(basePrice, input.discount ?? undefined);
    }
  }
  data.imageURLs = imageURLs;
  data.imagePublicIds = imagePublicIds;

  // Recompute finalPrice if price changed but discount wasn't part of payload:
  if (input.price !== undefined && input.discount === undefined) {
    const current = await db.product.findUnique({
      where: { id },
      select: { discount: true },
    });
    data.finalPrice = finalPriceFor(input.price, current?.discount ?? undefined);
  }

  await db.product.update({ where: { id }, data });

  // Sync legacy sizes if provided (replace-all).
  if (input.sizes) {
    await db.productSize.deleteMany({ where: { productId: id } });
    if (input.sizes.length) {
      await db.productSize.createMany({
        data: input.sizes.map((s) => ({ productId: id, sizeId: s.id, name: s.name })),
      });
    }
  }

  // Sync variants if provided (create new, update existing, delete missing).
  if (input.variants) {
    const existing = await db.productVariant.findMany({
      where: { productId: id },
      select: { id: true },
    });
    const incomingIds = new Set(
      input.variants.filter((v) => v.id).map((v) => v.id as string)
    );
    const toDelete = existing.filter((e) => !incomingIds.has(e.id)).map((e) => e.id);
    if (toDelete.length) {
      await db.productVariant.deleteMany({ where: { id: { in: toDelete } } });
    }
    for (const v of propagateColorFields(input.variants)) {
      if (v.id) {
        await db.productVariant.update({
          where: { id: v.id },
          data: {
            sizeId: v.sizeId || null,
            sizeName: v.sizeName || null,
            color: v.color || null,
            colorHex: v.colorHex || null,
            colorImage: v.colorImage || null,
            colorImagePublicId: v.colorImagePublicId || null,
            sku: v.sku,
            price: v.price,
            weightKg: v.weightKg,
            stockQuantity: v.stockQuantity,
            lowStockThreshold: v.lowStockThreshold,
            active: v.active,
          },
        });
      } else {
        await db.productVariant.create({
          data: {
            productId: id,
            sizeId: v.sizeId || undefined,
            sizeName: v.sizeName || undefined,
            color: v.color || undefined,
            colorHex: v.colorHex || undefined,
            colorImage: v.colorImage || undefined,
            colorImagePublicId: v.colorImagePublicId || undefined,
            sku: v.sku,
            price: v.price,
            weightKg: v.weightKg,
            stockQuantity: v.stockQuantity,
            lowStockThreshold: v.lowStockThreshold,
            active: v.active,
          },
        });
      }
    }
  }

  return db.product.findUnique({ where: { id }, include: { variants: true } });
}
