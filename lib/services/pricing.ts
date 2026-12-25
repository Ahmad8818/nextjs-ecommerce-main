import type { DealType } from "@prisma/client";
import { CURRENCY, formatCurrency } from "@/lib/currency";

/**
 * Pure pricing + stock normalization. NO database access — callers pass the
 * product, its variants, and the deals already known to apply. This keeps the
 * "server is the source of truth for price" rule (Security Rules / AD-8) in one
 * testable place, reused by the storefront and by checkout (Phase 3).
 *
 * AD-8 (pricing precedence): base price = variant.price. If any price-reducing
 * Deal (PERCENTAGE/FIXED) applies, the best (lowest) result wins. If no deal
 * applies, fall back to the product-level discount%. BUY_X_GET_Y is handled
 * at cart time because its discount depends on quantity.
 */

export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

/** A deal already determined to target a given product. */
export interface ApplicableDeal {
  id: string;
  title: string;
  type: DealType;
  value: number;
  buyX?: number | null;
  getY?: number | null;
}

export interface RawVariant {
  id: string;
  sizeId?: string | null;
  sizeName?: string | null;
  color?: string | null;
  colorHex?: string | null;
  colorImage?: string | null;
  sku: string;
  price: number;
  weightKg?: number | null;
  stockQuantity?: number | null;
  reservedQuantity?: number | null;
  lowStockThreshold?: number | null;
  active?: boolean | null;
  isSynthetic?: boolean;
}

export interface NormalizedVariant {
  id: string;
  sizeId: string | null;
  sizeName: string | null;
  color: string | null;
  colorHex: string | null;
  colorImage: string | null;
  sku: string;
  price: number; // original / pre-deal
  weightKg: number | null;
  effectivePrice: number; // after best deal or product discount
  onSale: boolean;
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  active: boolean;
  inStock: boolean;
  stockStatus: StockStatus;
  isSynthetic: boolean;
}

export interface DealBadge {
  dealId: string;
  type: DealType;
  label: string;
}

export interface ProductPricing {
  originalPrice: number; // lowest base price across active variants
  effectivePrice: number; // lowest effective price across active variants
  maxEffectivePrice: number; // highest effective price (for ranges)
  onSale: boolean;
  discountPercent: number | null; // representative %, for the card badge
  priceRange: { min: number; max: number };
}

const round2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

/** Apply a single price-reducing deal to a base price. BXGY leaves it unchanged. */
export function applyDealToPrice(base: number, deal: ApplicableDeal): number {
  if (deal.type === "PERCENTAGE") return round2(base * (1 - deal.value / 100));
  if (deal.type === "FIXED") return Math.max(0, round2(base - deal.value));
  return base; // BUY_X_GET_Y
}

/**
 * Effective unit price for a base price given applicable price deals and the
 * product-level discount fallback.
 */
export function computeEffectivePrice(
  base: number,
  opts: { priceDeals: ApplicableDeal[]; productDiscountPercent?: number }
): { effectivePrice: number; onSale: boolean } {
  const { priceDeals, productDiscountPercent = 0 } = opts;

  if (priceDeals.length > 0) {
    let best = base;
    priceDeals.forEach((d) => {
      const candidate = applyDealToPrice(base, d);
      if (candidate < best) best = candidate;
    });
    const effectivePrice = Math.min(best, base);
    return { effectivePrice, onSale: effectivePrice < base };
  }

  if (productDiscountPercent > 0) {
    const effectivePrice = Math.max(0, round2(base * (1 - productDiscountPercent / 100)));
    return { effectivePrice, onSale: effectivePrice < base };
  }

  return { effectivePrice: base, onSale: false };
}

/** Calculate the best quantity-based BXGY saving for one cart line. */
export function calculateBxgy(
  base: number,
  quantity: number,
  deals: ApplicableDeal[]
): { subtotal: number; freeQuantity: number; dealId: string | null } {
  let best = { subtotal: round2(base * quantity), freeQuantity: 0, dealId: null as string | null };
  deals.forEach((deal) => {
    if (!deal.buyX || !deal.getY || deal.buyX < 1 || deal.getY < 1) return;
    const bundleSize = deal.buyX + deal.getY;
    const freeQuantity = Math.floor(quantity / bundleSize) * deal.getY;
    const subtotal = round2(base * Math.max(0, quantity - freeQuantity));
    if (subtotal < best.subtotal) {
      best = { subtotal, freeQuantity, dealId: deal.id };
    }
  });
  return best;
}

/** Return the best price deal and its resulting unit price. */
export function bestPriceDeal(
  base: number,
  deals: ApplicableDeal[],
  productDiscountPercent = 0
): { effectivePrice: number; dealId: string | null } {
  const priceDeals = deals.filter((deal) => deal.type !== "BUY_X_GET_Y");
  let effectivePrice = priceDeals.length
    ? base
    : productDiscountPercent > 0
      ? Math.max(0, round2(base * (1 - productDiscountPercent / 100)))
      : base;
  let dealId: string | null = null;
  priceDeals.forEach((deal) => {
    const candidate = applyDealToPrice(base, deal);
    if (candidate < effectivePrice) {
      effectivePrice = candidate;
      dealId = deal.id;
    }
  });
  return { effectivePrice, dealId };
}

function stockStatusFor(available: number, threshold: number): StockStatus {
  if (available <= 0) return "OUT_OF_STOCK";
  if (available <= threshold) return "LOW_STOCK";
  return "IN_STOCK";
}

export function normalizeVariant(
  raw: RawVariant,
  opts: { priceDeals: ApplicableDeal[]; productDiscountPercent?: number }
): NormalizedVariant {
  const price = round2(raw.price ?? 0);
  const stockQuantity = Math.max(0, raw.stockQuantity ?? 0);
  const reservedQuantity = Math.max(0, raw.reservedQuantity ?? 0);
  const availableQuantity = Math.max(0, stockQuantity - reservedQuantity);
  const lowStockThreshold = raw.lowStockThreshold ?? 5;
  const active = raw.active !== false;

  const { effectivePrice, onSale } = computeEffectivePrice(price, opts);
  const inStock = active && availableQuantity > 0;

  return {
    id: raw.id,
    sizeId: raw.sizeId ?? null,
    sizeName: raw.sizeName ?? null,
    color: raw.color ?? null,
    colorHex: raw.colorHex ?? null,
    colorImage: raw.colorImage ?? null,
    sku: raw.sku,
    price,
    weightKg: raw.weightKg ?? null,
    effectivePrice,
    onSale,
    stockQuantity,
    reservedQuantity,
    availableQuantity,
    lowStockThreshold,
    active,
    inStock,
    stockStatus: stockStatusFor(availableQuantity, lowStockThreshold),
    isSynthetic: raw.isSynthetic ?? false,
  };
}

/** Build the card/detail badge list from the deals applicable to a product. */
export function buildDealBadges(
  deals: ApplicableDeal[],
  fallbackDiscountPercent?: number
): DealBadge[] {
  const badges: DealBadge[] = [];

  deals.forEach((d) => {
    if (d.type === "PERCENTAGE") {
      badges.push({ dealId: d.id, type: d.type, label: `-${Math.round(d.value)}%` });
    } else if (d.type === "FIXED") {
      badges.push({
        dealId: d.id,
        type: d.type,
        label: `${formatCurrency(d.value, CURRENCY)} OFF`,
      });
    } else if (d.type === "BUY_X_GET_Y" && d.buyX && d.getY) {
      badges.push({
        dealId: d.id,
        type: d.type,
        label: `Buy ${d.buyX} Get ${d.getY} Free`,
      });
    }
  });

  if (badges.length === 0 && fallbackDiscountPercent && fallbackDiscountPercent > 0) {
    badges.push({
      dealId: "product-discount",
      type: "PERCENTAGE",
      label: `-${Math.round(fallbackDiscountPercent)}%`,
    });
  }

  return badges;
}

/** Aggregate product-level pricing from its normalized (active) variants. */
export function summarizePricing(variants: NormalizedVariant[]): ProductPricing {
  const active = variants.filter((v) => v.active);
  const pool = active.length > 0 ? active : variants;

  if (pool.length === 0) {
    return {
      originalPrice: 0,
      effectivePrice: 0,
      maxEffectivePrice: 0,
      onSale: false,
      discountPercent: null,
      priceRange: { min: 0, max: 0 },
    };
  }

  let minEffective = Infinity;
  let maxEffective = -Infinity;
  let originalAtMin = 0;

  pool.forEach((v) => {
    if (v.effectivePrice < minEffective) {
      minEffective = v.effectivePrice;
      originalAtMin = v.price;
    }
    if (v.effectivePrice > maxEffective) maxEffective = v.effectivePrice;
  });

  const onSale = pool.some((v) => v.onSale);
  const discountPercent =
    onSale && originalAtMin > 0
      ? Math.round(((originalAtMin - minEffective) / originalAtMin) * 100)
      : null;

  return {
    originalPrice: originalAtMin,
    effectivePrice: minEffective,
    maxEffectivePrice: maxEffective,
    onSale,
    discountPercent: discountPercent && discountPercent > 0 ? discountPercent : null,
    priceRange: { min: minEffective, max: maxEffective },
  };
}

export function aggregateStock(variants: NormalizedVariant[]): {
  totalStock: number;
  stockStatus: StockStatus;
} {
  const active = variants.filter((v) => v.active);
  const pool = active.length > 0 ? active : variants;
  let total = 0;
  let maxThreshold = 0;
  pool.forEach((v) => {
    total += v.availableQuantity;
    if (v.lowStockThreshold > maxThreshold) maxThreshold = v.lowStockThreshold;
  });
  return { totalStock: total, stockStatus: stockStatusFor(total, maxThreshold) };
}

// ── Colour grouping for product cards ──
export interface StoreColorSize {
  variantId: string; sizeName: string | null; sku: string;
  price: number; effectivePrice: number; availableQuantity: number; inStock: boolean;
}
export interface StoreColor {
  name: string; hex: string | null; image: string | null; inStock: boolean;
  sizes: StoreColorSize[];
}
/** Group active variants into card colours (first-seen order). */
export function groupColors(variants: NormalizedVariant[], fallbackImage: string | null): StoreColor[] {
  const map = new Map<string, StoreColor>();
  for (const v of variants) {
    if (!v.active || !v.color) continue;
    const key = v.color.trim().toLowerCase();
    let c = map.get(key);
    if (!c) { c = { name: v.color.trim(), hex: v.colorHex, image: v.colorImage ?? fallbackImage, inStock: false, sizes: [] }; map.set(key, c); }
    if (!c.hex && v.colorHex) c.hex = v.colorHex;
    if (v.colorImage) c.image = v.colorImage;
    if (v.inStock) c.inStock = true;
    c.sizes.push({ variantId: v.id, sizeName: v.sizeName, sku: v.sku, price: v.price, effectivePrice: v.effectivePrice, availableQuantity: v.availableQuantity, inStock: v.inStock });
  }
  return Array.from(map.values());
}
/** Same colour across sizes shares image/hex: fill blanks from any sibling row. */
export function propagateColorFields<T extends { color?: string | null; colorHex?: string | null; colorImage?: string | null; colorImagePublicId?: string | null }>(variants: T[]): T[] {
  const byColor = new Map<string, T>();
  for (const v of variants) { const k=(v.color??"").trim().toLowerCase(); if(k && (v.colorImage||v.colorHex) && !byColor.has(k)) byColor.set(k,v); }
  return variants.map(v=>{ const s=byColor.get((v.color??"").trim().toLowerCase()); return s?{...v,colorHex:v.colorHex??s.colorHex??null,colorImage:v.colorImage??s.colorImage??null,colorImagePublicId:v.colorImagePublicId??s.colorImagePublicId??null}:v; });
}
