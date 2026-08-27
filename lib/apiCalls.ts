import {
  Deal,
  ProductDetail,
  ProductPage,
  StoreBillboard,
  StoreCategory,
} from "@/types";
import axios from "axios";

/**
 * Storefront data access. All catalog reads go through the Phase 2 API, which
 * returns SERVER-computed pricing/stock and cursor-paginated product pages
 * (never the full catalog — Performance Rules).
 */

// Browser requests must stay same-origin. A public API URL such as a local
// development address can otherwise be bundled into the Vercel client and
// trigger CORS errors. Keep the override only for server-side callers.
const BASE = typeof window === "undefined" ? process.env.NEXT_PUBLIC_API_URL || "" : "";

export type ProductQueryParams = {
  cursor?: string;
  limit?: number;
  category?: string;
  q?: string;
  sort?: string;
  minPrice?: number;
  maxPrice?: number;
  featured?: boolean;
  dealsOnly?: boolean;
};

export function buildProductQuery(params: ProductQueryParams = {}): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "") return;
    sp.set(k, String(v));
  });
  const str = sp.toString();
  return str ? `?${str}` : "";
}

export async function getProducts(
  params: ProductQueryParams = {}
): Promise<ProductPage> {
  const res = await axios.get(`${BASE}/api/product${buildProductQuery(params)}`);
  return res.data;
}

export async function getCategoryProducts(
  category: string,
  params: ProductQueryParams = {}
): Promise<ProductPage> {
  const res = await axios.get(
    `${BASE}/api/product/category/${encodeURIComponent(category)}${buildProductQuery(
      params
    )}`
  );
  return res.data;
}

export async function getProduct(productId: string): Promise<ProductDetail> {
  const res = await axios.get(`${BASE}/api/product/${productId}`);
  return res.data;
}

export const getCategories = async (
  activeOnly = false
): Promise<StoreCategory[]> => {
  const res = await axios.get(
    `${BASE}/api/categories${activeOnly ? "?active=true" : ""}`
  );
  return res.data;
};

export const getBillboards = async (
  activeOnly = false
): Promise<StoreBillboard[]> => {
  const res = await axios.get(
    `${BASE}/api/billboards${activeOnly ? "?active=true" : ""}`
  );
  return res.data;
};

export const getLiveDeals = async (): Promise<Deal[]> => {
  const res = await axios.get(`${BASE}/api/deals`);
  return res.data;
};

export async function getSearchSuggestions(q: string, limit = 6) {
  const res = await axios.get(
    `${BASE}/api/search?q=${encodeURIComponent(q)}&limit=${limit}`
  );
  return res.data as {
    products: { id: string; title: string; image: string | null; effectivePrice: number; onSale: boolean }[];
    categories: { id: string; name: string; slug: string }[];
  };
}
