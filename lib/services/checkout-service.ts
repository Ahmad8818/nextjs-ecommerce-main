import { db } from "@/lib/db";
import { CURRENCY } from "@/lib/currency";
import { dealsForProduct, getLiveDeals, splitDeals } from "@/lib/services/deal-service";
import {
  normalizeProduct,
  type StoreProduct,
  type StoreVariant,
} from "@/lib/services/product-service";
import { bestPriceDeal, calculateBxgy } from "@/lib/services/pricing";
import { resolveDeliveryCharge } from "@/lib/services/delivery-service";
import type { CartLineInput } from "@/lib/validations/checkout";

/**
 * Server-authoritative checkout pricing (Phase 3, Security Rules / AD-8).
 *
 * The client sends only { variantId, quantity }. Every displayed and charged
 * amount is recomputed here from the DB via the SAME normalizeProduct() path the
 * storefront used, so the quote is identical to the catalog and impossible to
 * tamper with. Synthetic "default-<productId>" variants (legacy products, AD-9)
 * are supported and carry no stock reservation.
 */

const round2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
const SYNTHETIC_PREFIX = "default-";

export interface PricedLine {
  variantId: string; // as sent by the client (may be synthetic)
  realVariantId: string | null; // null for synthetic legacy variants (no stock row)
  productId: string;
  title: string;
  image: string | null;
  category: string;
  sku: string;
  sizeName: string | null;
  color: string | null;
  unitOriginalPrice: number;
  unitPrice: number; // effective (after best deal / product discount)
  weightKg: number | null;
  quantity: number;
  lineSubtotal: number;
  lineOriginalSubtotal: number;
  availableQuantity: number;
  inStock: boolean;
  issue: string | null;
  appliedDealIds: string[];
}

export interface CartQuote {
  lines: PricedLine[];
  currency: string;
  subtotal: number; // sum of effective line subtotals (what we charge for goods)
  originalSubtotal: number;
  discountAmount: number; // savings vs. original prices
  itemCount: number;
  valid: boolean; // every line resolvable AND in stock at requested qty
  issues: string[];
}

export interface CheckoutQuote extends CartQuote {
  deliveryCharge: number;
  deliveryConfigured: boolean;
  totalWeightKg: number;
  deliveryRatePerKg: number;
  total: number; // subtotal + delivery (NO TAX — CLAUDE.md)
}

/**
 * Price a set of cart lines from the DB. Pure read; no reservation, no writes.
 * Reused by the preview endpoint and by order creation (single source of truth).
 */
export async function priceCart(items: CartLineInput[]): Promise<CartQuote> {
  const realIds: string[] = [];
  const productIdSet = new Set<string>();

  items.forEach((item) => {
    if (item.variantId.startsWith(SYNTHETIC_PREFIX)) {
      productIdSet.add(item.variantId.slice(SYNTHETIC_PREFIX.length));
    } else {
      realIds.push(item.variantId);
    }
  });

  // Map real variant ids → their product ids.
  const variantRows = realIds.length
    ? await db.productVariant.findMany({
        where: { id: { in: realIds } },
        select: { id: true, productId: true },
      })
    : [];
  variantRows.forEach((v) => productIdSet.add(v.productId));

  const products = productIdSet.size
    ? await db.product.findMany({
        where: { id: { in: Array.from(productIdSet) } },
        include: { variants: true },
      })
    : [];

  const liveDeals = await getLiveDeals();
  const variantIndex = new Map<
    string,
    {
      product: StoreProduct;
      variant: StoreVariant;
      deals: ReturnType<typeof dealsForProduct>;
      productDiscountPercent: number;
    }
  >();
  products.forEach((p) => {
    const normalized = normalizeProduct(p, liveDeals);
    const deals = dealsForProduct(liveDeals, { id: p.id, categoryId: p.categoryId });
    normalized.variants.forEach((v) =>
      variantIndex.set(v.id, {
        product: normalized,
        variant: v,
        deals,
        productDiscountPercent: p.discount ?? 0,
      })
    );
  });

  const lines: PricedLine[] = [];
  const issues: string[] = [];
  let subtotal = 0;
  let originalSubtotal = 0;
  let itemCount = 0;

  items.forEach((item) => {
    const found = variantIndex.get(item.variantId);
    if (!found) {
      issues.push("An item in your cart is no longer available.");
      lines.push({
        variantId: item.variantId,
        realVariantId: null,
        productId: "",
        title: "Unavailable item",
        image: null,
        category: "",
        sku: "",
        sizeName: null,
        color: null,
        unitOriginalPrice: 0,
        unitPrice: 0,
        weightKg: null,
        quantity: item.quantity,
        lineSubtotal: 0,
        lineOriginalSubtotal: 0,
        availableQuantity: 0,
        inStock: false,
        issue: "No longer available",
        appliedDealIds: [],
      });
      return;
    }

    const { product, variant, deals, productDiscountPercent } = found;
    const qty = item.quantity;
    let issue: string | null = null;

    if (!variant.active) {
      issue = "No longer available";
      issues.push(`${product.title} is no longer available.`);
    } else if (variant.availableQuantity < qty) {
      issue =
        variant.availableQuantity > 0
          ? `Only ${variant.availableQuantity} left`
          : "Out of stock";
      issues.push(
        variant.availableQuantity > 0
          ? `${product.title}: only ${variant.availableQuantity} left in stock.`
          : `${product.title} is out of stock.`
      );
    }

    const { priceDeals } = splitDeals(deals);
    const winningPrice = bestPriceDeal(
      variant.price,
      priceDeals,
      productDiscountPercent
    );
    const bxgy = calculateBxgy(
      winningPrice.effectivePrice,
      qty,
      deals.filter((deal) => deal.type === "BUY_X_GET_Y")
    );
    const lineSubtotal = bxgy.dealId ? bxgy.subtotal : round2(winningPrice.effectivePrice * qty);
    const appliedDealIds = [winningPrice.dealId, bxgy.dealId].filter(
      (dealId): dealId is string => Boolean(dealId)
    );
    const lineOriginalSubtotal = round2(variant.price * qty);
    subtotal += lineSubtotal;
    originalSubtotal += lineOriginalSubtotal;
    itemCount += qty;

    lines.push({
      variantId: item.variantId,
      realVariantId: variant.isSynthetic ? null : variant.id,
      productId: product.id,
      title: product.title,
      image: variant.colorImage ?? product.image,
      category: product.category,
      sku: variant.sku,
      sizeName: variant.sizeName,
      color: variant.color,
      unitOriginalPrice: variant.price,
      unitPrice: round2(lineSubtotal / qty),
      weightKg: variant.weightKg ?? 0.5,
      quantity: qty,
      lineSubtotal,
      lineOriginalSubtotal,
      availableQuantity: variant.availableQuantity,
      inStock: issue === null,
      issue,
      appliedDealIds,
    });
  });

  const valid = lines.length > 0 && lines.every((l) => l.inStock);

  return {
    lines,
    currency: CURRENCY.code,
    subtotal: round2(subtotal),
    originalSubtotal: round2(originalSubtotal),
    discountAmount: round2(originalSubtotal - subtotal),
    itemCount,
    valid,
    issues,
  };
}

/** Full checkout quote: priced cart + resolved delivery + grand total. */
export async function quoteCheckout(
  items: CartLineInput[],
  region: { country: string; city?: string | null }
): Promise<CheckoutQuote> {
  const cart = await priceCart(items);
  const weightItems = cart.lines.map((line) => ({
    quantity: line.quantity,
    weightKg: line.weightKg ?? 0.5,
  }));
  const delivery = await resolveDeliveryCharge(region, weightItems);
  const total = round2(cart.subtotal + delivery.charge);
  return {
    ...cart,
    deliveryCharge: delivery.charge,
    deliveryConfigured: delivery.configured,
    totalWeightKg: delivery.totalWeightKg ?? 0,
    deliveryRatePerKg: delivery.deliveryRatePerKg ?? 0,
    total,
  };
}
