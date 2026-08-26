import { describe, it, expect } from "vitest";
import {
  applyDealToPrice,
  bestPriceDeal,
  calculateBxgy,
  computeEffectivePrice,
  normalizeVariant,
  summarizePricing,
  aggregateStock,
  buildDealBadges,
  type ApplicableDeal,
  type RawVariant,
} from "@/lib/services/pricing";

// The money math is the heart of the "server is the source of truth for price"
// rule (Security Rules / AD-8). A regression here silently over/undercharges
// customers, so these lock the exact numeric behaviour.

const deal = (over: Partial<ApplicableDeal> & Pick<ApplicableDeal, "type">): ApplicableDeal => ({
  id: "d1",
  title: "Deal",
  value: 0,
  ...over,
});

const rawVariant = (over: Partial<RawVariant> = {}): RawVariant => ({
  id: "v1",
  sku: "SKU-1",
  price: 2500,
  stockQuantity: 10,
  reservedQuantity: 0,
  active: true,
  ...over,
});

describe("quantity-based deals", () => {
  it("charges only the paid units for a Buy 2 Get 1 deal", () => {
    const result = calculateBxgy(1000, 6, [deal({ id: "bxgy", type: "BUY_X_GET_Y", buyX: 2, getY: 1 })]);
    expect(result).toEqual({ subtotal: 4000, freeQuantity: 2, dealId: "bxgy" });
  });

  it("does not claim a BXGY deal before a complete bundle exists", () => {
    const result = calculateBxgy(1000, 2, [deal({ id: "bxgy", type: "BUY_X_GET_Y", buyX: 2, getY: 1 })]);
    expect(result).toEqual({ subtotal: 2000, freeQuantity: 0, dealId: null });
  });

  it("returns the winning price deal id", () => {
    const result = bestPriceDeal(1000, [
      deal({ id: "ten", type: "PERCENTAGE", value: 10 }),
      deal({ id: "fixed", type: "FIXED", value: 200 }),
    ]);
    expect(result).toEqual({ effectivePrice: 800, dealId: "fixed" });
  });
});

describe("applyDealToPrice", () => {
  it("applies a PERCENTAGE reduction", () => {
    expect(applyDealToPrice(2500, deal({ type: "PERCENTAGE", value: 10 }))).toBe(2250);
  });

  it("rounds PERCENTAGE results to 2 decimals", () => {
    expect(applyDealToPrice(100, deal({ type: "PERCENTAGE", value: 33 }))).toBe(67);
  });

  it("applies a FIXED reduction", () => {
    expect(applyDealToPrice(2500, deal({ type: "FIXED", value: 500 }))).toBe(2000);
  });

  it("clamps FIXED reductions at 0 (never negative)", () => {
    expect(applyDealToPrice(2500, deal({ type: "FIXED", value: 3000 }))).toBe(0);
  });

  it("leaves the price unchanged for BUY_X_GET_Y (badge-only)", () => {
    expect(applyDealToPrice(2500, deal({ type: "BUY_X_GET_Y", value: 0, buyX: 2, getY: 1 }))).toBe(2500);
  });
});

describe("computeEffectivePrice", () => {
  it("returns the base price when nothing applies", () => {
    expect(computeEffectivePrice(2500, { priceDeals: [] })).toEqual({
      effectivePrice: 2500,
      onSale: false,
    });
  });

  it("picks the single best (lowest) deal among several", () => {
    const res = computeEffectivePrice(2500, {
      priceDeals: [deal({ type: "PERCENTAGE", value: 10 }), deal({ type: "FIXED", value: 500 })],
    });
    // 10% -> 2250, ₨500 off -> 2000; the lower wins.
    expect(res).toEqual({ effectivePrice: 2000, onSale: true });
  });

  it("falls back to the product discount ONLY when no deals apply (AD-8 precedence)", () => {
    // A live price deal must WIN over the product-level discount fallback, even
    // when the product discount would be cheaper — deals take precedence.
    const withDeal = computeEffectivePrice(2500, {
      priceDeals: [deal({ type: "PERCENTAGE", value: 10 })], // -> 2250
      productDiscountPercent: 50, // would be 1250, but must be ignored
    });
    expect(withDeal.effectivePrice).toBe(2250);

    const noDeal = computeEffectivePrice(2500, {
      priceDeals: [],
      productDiscountPercent: 20, // -> 2000
    });
    expect(noDeal).toEqual({ effectivePrice: 2000, onSale: true });
  });

  it("does not mark onSale for a 0% deal", () => {
    expect(computeEffectivePrice(2500, { priceDeals: [deal({ type: "PERCENTAGE", value: 0 })] })).toEqual({
      effectivePrice: 2500,
      onSale: false,
    });
  });

  it("clamps a large FIXED deal at 0", () => {
    expect(computeEffectivePrice(100, { priceDeals: [deal({ type: "FIXED", value: 999 })] })).toEqual({
      effectivePrice: 0,
      onSale: true,
    });
  });
});

describe("normalizeVariant", () => {
  it("computes availableQuantity = stock - reserved", () => {
    const v = normalizeVariant(rawVariant({ stockQuantity: 10, reservedQuantity: 3 }), { priceDeals: [] });
    expect(v.availableQuantity).toBe(7);
    expect(v.inStock).toBe(true);
    expect(v.stockStatus).toBe("IN_STOCK");
  });

  it("clamps availability to 0 when reserved exceeds stock", () => {
    const v = normalizeVariant(rawVariant({ stockQuantity: 2, reservedQuantity: 5 }), { priceDeals: [] });
    expect(v.availableQuantity).toBe(0);
    expect(v.inStock).toBe(false);
    expect(v.stockStatus).toBe("OUT_OF_STOCK");
  });

  it("is out of stock (not purchasable) when inactive, even with stock on hand", () => {
    const v = normalizeVariant(rawVariant({ stockQuantity: 50, active: false }), { priceDeals: [] });
    expect(v.active).toBe(false);
    expect(v.inStock).toBe(false);
  });

  it("uses the default low-stock threshold of 5 and reports LOW_STOCK at the boundary", () => {
    const low = normalizeVariant(rawVariant({ stockQuantity: 5, reservedQuantity: 0 }), { priceDeals: [] });
    expect(low.lowStockThreshold).toBe(5);
    expect(low.stockStatus).toBe("LOW_STOCK");

    const ok = normalizeVariant(rawVariant({ stockQuantity: 6 }), { priceDeals: [] });
    expect(ok.stockStatus).toBe("IN_STOCK");
  });

  it("carries the effective price and onSale flag through from the deal", () => {
    const v = normalizeVariant(rawVariant({ price: 2500 }), {
      priceDeals: [deal({ type: "PERCENTAGE", value: 20 })],
    });
    expect(v.price).toBe(2500);
    expect(v.effectivePrice).toBe(2000);
    expect(v.onSale).toBe(true);
  });
});

describe("summarizePricing", () => {
  it("returns zeros for an empty variant list", () => {
    expect(summarizePricing([])).toMatchObject({
      originalPrice: 0,
      effectivePrice: 0,
      onSale: false,
      discountPercent: null,
    });
  });

  it("reports the lowest effective price with its original, the max, and the discount %", () => {
    const onSaleVariant = normalizeVariant(rawVariant({ price: 2500 }), {
      priceDeals: [deal({ type: "PERCENTAGE", value: 10 })], // effective 2250
    });
    const fullPriceVariant = normalizeVariant(rawVariant({ id: "v2", price: 3000 }), { priceDeals: [] });

    const summary = summarizePricing([onSaleVariant, fullPriceVariant]);
    expect(summary.effectivePrice).toBe(2250);
    expect(summary.originalPrice).toBe(2500); // original AT the min-effective variant
    expect(summary.maxEffectivePrice).toBe(3000);
    expect(summary.onSale).toBe(true);
    expect(summary.discountPercent).toBe(10); // (2500-2250)/2500
    expect(summary.priceRange).toEqual({ min: 2250, max: 3000 });
  });

  it("ignores inactive variants when active ones exist", () => {
    const active = normalizeVariant(rawVariant({ price: 2000, active: true }), { priceDeals: [] });
    const inactiveCheaper = normalizeVariant(rawVariant({ id: "v2", price: 1000, active: false }), {
      priceDeals: [],
    });
    // The inactive ₨1000 variant must NOT set the displayed floor price.
    expect(summarizePricing([active, inactiveCheaper]).effectivePrice).toBe(2000);
  });

  it("has no discount percent when nothing is on sale", () => {
    const a = normalizeVariant(rawVariant({ price: 2000 }), { priceDeals: [] });
    const b = normalizeVariant(rawVariant({ id: "v2", price: 2500 }), { priceDeals: [] });
    const summary = summarizePricing([a, b]);
    expect(summary.onSale).toBe(false);
    expect(summary.discountPercent).toBeNull();
  });
});

describe("aggregateStock", () => {
  it("sums availability across variants and reports IN_STOCK above threshold", () => {
    const a = normalizeVariant(rawVariant({ stockQuantity: 10, reservedQuantity: 3, lowStockThreshold: 5 }), {
      priceDeals: [],
    });
    const b = normalizeVariant(rawVariant({ id: "v2", stockQuantity: 3, lowStockThreshold: 8 }), {
      priceDeals: [],
    });
    // available 7 + 3 = 10, maxThreshold 8 -> 10 > 8 -> IN_STOCK
    expect(aggregateStock([a, b])).toEqual({ totalStock: 10, stockStatus: "IN_STOCK" });
  });

  it("reports OUT_OF_STOCK when nothing is available", () => {
    const a = normalizeVariant(rawVariant({ stockQuantity: 0 }), { priceDeals: [] });
    expect(aggregateStock([a])).toEqual({ totalStock: 0, stockStatus: "OUT_OF_STOCK" });
  });

  it("reports LOW_STOCK when the total is at or below the max threshold", () => {
    const a = normalizeVariant(rawVariant({ stockQuantity: 4, lowStockThreshold: 5 }), { priceDeals: [] });
    expect(aggregateStock([a])).toEqual({ totalStock: 4, stockStatus: "LOW_STOCK" });
  });
});

describe("buildDealBadges", () => {
  it("labels a PERCENTAGE deal", () => {
    expect(buildDealBadges([deal({ id: "p", type: "PERCENTAGE", value: 15 })])).toEqual([
      { dealId: "p", type: "PERCENTAGE", label: "-15%" },
    ]);
  });

  it("labels a FIXED deal in PKR", () => {
    expect(buildDealBadges([deal({ id: "f", type: "FIXED", value: 500 })])).toEqual([
      { dealId: "f", type: "FIXED", label: "₨ 500 OFF" },
    ]);
  });

  it("labels a BUY_X_GET_Y deal", () => {
    expect(buildDealBadges([deal({ id: "b", type: "BUY_X_GET_Y", value: 0, buyX: 2, getY: 1 })])).toEqual([
      { dealId: "b", type: "BUY_X_GET_Y", label: "Buy 2 Get 1 Free" },
    ]);
  });

  it("omits a BUY_X_GET_Y badge when buyX/getY are missing", () => {
    expect(buildDealBadges([deal({ id: "b", type: "BUY_X_GET_Y", value: 0 })])).toEqual([]);
  });

  it("falls back to the product discount badge only when there are no deal badges", () => {
    expect(buildDealBadges([], 20)).toEqual([
      { dealId: "product-discount", type: "PERCENTAGE", label: "-20%" },
    ]);
  });

  it("does not add the product-discount fallback when a deal badge exists", () => {
    const badges = buildDealBadges([deal({ id: "p", type: "PERCENTAGE", value: 10 })], 20);
    expect(badges).toHaveLength(1);
    expect(badges[0].dealId).toBe("p");
  });
});
