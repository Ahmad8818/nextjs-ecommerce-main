import type { Deal } from "@prisma/client";
import { db } from "@/lib/db";
import type { ApplicableDeal } from "@/lib/services/pricing";

/**
 * Deal data access + applicability resolution. Pricing math lives in
 * lib/services/pricing.ts; this module decides WHICH deals target a product
 * and applies server-side only (Deal Rules / AD-8). The client never computes
 * or sends deal pricing.
 */

/** A deal is "live" when active, within its window, and under any usage cap. */
export function isDealLive(deal: Deal, now: Date): boolean {
  if (!deal.active) return false;
  if (deal.startAt > now) return false;
  if (deal.endAt <= now) return false;
  if (deal.usageLimit != null && deal.usageCount >= deal.usageLimit) return false;
  return true;
}

/** Fetch all currently-live deals (bounded set — safe to filter in memory). */
export async function getLiveDeals(now: Date = new Date()): Promise<Deal[]> {
  const deals = await db.deal.findMany({
    where: {
      active: true,
      startAt: { lte: now },
      endAt: { gt: now },
    },
    orderBy: { endAt: "asc" },
  });
  return deals.filter((d) => isDealLive(d, now));
}

export function toApplicable(deal: Deal): ApplicableDeal {
  return {
    id: deal.id,
    title: deal.title,
    type: deal.type,
    value: deal.value,
    buyX: deal.buyX,
    getY: deal.getY,
  };
}

/** Resolve which of the given live deals target a specific product. */
export function dealsForProduct(
  deals: Deal[],
  product: { id: string; categoryId?: string | null }
): ApplicableDeal[] {
  const out: ApplicableDeal[] = [];
  deals.forEach((deal) => {
    let applies = false;
    if (deal.targetType === "STORE") {
      applies = true;
    } else if (deal.targetType === "CATEGORY") {
      applies = !!product.categoryId && deal.categoryIds.includes(product.categoryId);
    } else if (deal.targetType === "PRODUCT") {
      applies = deal.productIds.includes(product.id);
    }
    if (applies) out.push(toApplicable(deal));
  });
  return out;
}

/** Split applicable deals into price-reducing vs. buy-x-get-y (badge only). */
export function splitDeals(deals: ApplicableDeal[]): {
  priceDeals: ApplicableDeal[];
  bxgyDeals: ApplicableDeal[];
} {
  const priceDeals: ApplicableDeal[] = [];
  const bxgyDeals: ApplicableDeal[] = [];
  deals.forEach((d) => {
    if (d.type === "BUY_X_GET_Y") bxgyDeals.push(d);
    else priceDeals.push(d);
  });
  return { priceDeals, bxgyDeals };
}
