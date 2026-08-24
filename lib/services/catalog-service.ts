import { db } from "@/lib/db";

/**
 * Server-side catalog reads for categories & billboards. Lets server components
 * (e.g. the home page) load data DIRECTLY through the service layer instead of
 * fetching their own HTTP API routes with a relative URL (which fails during
 * SSR). The category/billboard API routes reuse these too (DRY).
 */

/** Legacy docs (active == null) are treated as active. */
const activeWhere = { OR: [{ active: true }, { active: null }] };

export function listCategories(activeOnly = false) {
  return db.category.findMany({
    where: activeOnly ? activeWhere : undefined,
    orderBy: [{ sortOrder: "asc" }, { category: "asc" }],
  });
}

export function listBillboards(activeOnly = false) {
  return db.billboard.findMany({
    where: activeOnly ? activeWhere : undefined,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });
}
