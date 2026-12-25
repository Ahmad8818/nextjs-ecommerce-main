// ─────────────────────────── Legacy (kept for back-compat) ─────────────
// Older admin components + the historical order/cart code still reference
// these shapes. New storefront code uses the Store* types below, which mirror
// the server-computed payloads from lib/services/product-service.
export interface Product {
  id: string;
  category: string;
  description: string;
  title: string;
  price: string;
  featured: boolean;
  imageURLs: string[];
  discount?: number;
  finalPrice?: number;
  size?: string;
}

export interface Image {
  id: string;
  url: string;
}

export interface Billboard {
  id: string;
  label: string;
  imageURL: string;
}

export interface Category {
  id: string;
  category: string;
  billboardId: string;
}

export interface SelectedSize {
  id: string;
  name: string;
}

export interface RequestData {
  title: string;
  description: string;
  price: number;
  files: File[];
  featured: boolean;
  category: string;
  sizes: SelectedSize[];
  categoryId: string;
  discount?: number;
}

// ─────────────────────────── Storefront (Phase 2) ──────────────────────
// These mirror the client-safe, SERVER-computed shapes returned by the
// catalog API (lib/services/product-service.ts + lib/services/pricing.ts).
// Price/stock/discount are authoritative from the server; the client never
// recomputes them.

export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
export type DealType = "PERCENTAGE" | "FIXED" | "BUY_X_GET_Y";
export type DealTargetType = "PRODUCT" | "CATEGORY" | "STORE";

export interface DealBadge {
  dealId: string;
  type: DealType;
  label: string;
}

export interface StoreVariant {
  id: string;
  sizeId: string | null;
  sizeName: string | null;
  color: string | null;
  colorHex: string | null;
  colorImage: string | null;
  sku: string;
  price: number; // original / pre-deal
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

export interface StoreColorSize {
  variantId: string;
  sizeName: string | null;
  sku: string;
  price: number;
  effectivePrice: number;
  availableQuantity: number;
  inStock: boolean;
}
export interface StoreColor {
  name: string;
  hex: string | null;
  image: string | null;
  inStock: boolean;
  sizes: StoreColorSize[];
}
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

export interface ProductDetail extends StoreProduct {
  legacySizes: { id: string; name: string }[];
}

export interface ProductPage {
  items: StoreProduct[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface StoreCategory {
  id: string;
  category: string;
  slug?: string | null;
  image?: string | null;
  imagePublicId?: string | null;
  active?: boolean | null;
  sortOrder?: number | null;
  productCount?: number;
  billboardId?: string | null;
}

export interface StoreBillboard {
  id: string;
  imageURL: string;
  imagePublicId?: string | null;
  categoryId?: string | null;
  active?: boolean | null;
  sortOrder?: number | null;
}

export interface Deal {
  id: string;
  title: string;
  description?: string | null;
  image?: string | null;
  type: DealType;
  value: number;
  targetType: DealTargetType;
  productIds: string[];
  categoryIds: string[];
  buyX?: number | null;
  getY?: number | null;
  startAt: string;
  endAt: string;
  active: boolean;
}
