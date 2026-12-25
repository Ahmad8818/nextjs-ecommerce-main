import { db } from "@/lib/db";

/**
 * Server-side catalog reads for categories & billboards. Lets server components
 * (e.g. the home page) load data DIRECTLY through the service layer instead of
 * fetching their own HTTP API routes with a relative URL (which fails during
 * SSR). The category/billboard API routes reuse these too (DRY).
 */

/** Legacy docs (active == null) are treated as active. */
const activeWhere = { OR: [{ active: true }, { active: null }] };

export async function listCategories(activeOnly = false) {
  const categories = await db.category.findMany({
    where: activeOnly ? activeWhere : undefined,
    orderBy: [{ sortOrder: "asc" }, { category: "asc" }],
  });
  // Active product count per category for category cards (one grouped query).
  const counts = await db.product.groupBy({
    by: ["categoryId"],
    where: { OR: [{ active: true }, { active: null }] },
    _count: { _all: true },
  }).catch(() => [] as { categoryId: string; _count: { _all: number } }[]);
  const byId = new Map(counts.map((c: { categoryId: string; _count: { _all: number } }) => [c.categoryId, c._count._all]));
  return categories.map((c: (typeof categories)[number]) => ({ ...c, productCount: byId.get(c.id) ?? 0 }));
}

export function listBillboards(activeOnly = false) {
  return db.billboard.findMany({
    where: activeOnly ? activeWhere : undefined,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}
