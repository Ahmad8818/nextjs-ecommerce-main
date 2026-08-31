import type { DeliveryCharge } from "@prisma/client";
import { db } from "@/lib/db";
import { CheckoutError } from "@/lib/services/order-service";
import type {
  DeliveryChargeCreateInput,
  DeliveryChargeUpdateInput,
} from "@/lib/validations/store";

const round2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
const round3 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 1000) / 1000;
const norm = (s?: string | null) => (s ?? "").trim().toLowerCase();

export interface WeightShippingItem {
  quantity: number;
  weightKg: number | string | null | undefined;
}

export interface DeliveryQuote {
  charge: number;
  configured: boolean;
  matchedBy: "city" | "country" | "default" | "weight" | "none";
  totalWeightKg?: number;
  deliveryRatePerKg?: number;
}

export function sanitizeWeightKg(value: number | string | null | undefined): number {
  const parsed = typeof value === "string" ? Number(value) : value ?? NaN;
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new CheckoutError("Each variant must have a valid weight greater than 0 KG.", 400);
  }
  const rounded = round3(parsed);
  if (rounded <= 0) throw new CheckoutError("Weight must be greater than 0 KG.", 400);
  return rounded;
}

export function normalizeWeightEntry(value: number | string | null | undefined): number {
  return sanitizeWeightKg(value);
}

export function calculateWeightBasedShipping(
  items: WeightShippingItem[],
  deliveryRatePerKg: number
): { totalWeightKg: number; deliveryRatePerKg: number; deliveryCharge: number } {
  if (!Number.isFinite(deliveryRatePerKg) || deliveryRatePerKg <= 0) {
    throw new CheckoutError("Delivery rate per KG must be greater than 0.", 400);
  }

  let totalWeightKg = 0;
  items.forEach((item) => {
    const qty = Number(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) {
      throw new CheckoutError("Each cart item quantity must be a positive whole number.", 400);
    }
    const weight = normalizeWeightEntry(item.weightKg);
    totalWeightKg += weight * qty;
  });

  const rate = round2(deliveryRatePerKg);
  return {
    totalWeightKg: round3(totalWeightKg),
    deliveryRatePerKg: rate,
    deliveryCharge: round2(totalWeightKg * rate),
  };
}

export async function getDeliveryRatePerKg(): Promise<number> {
  const settings = await db.storeSettings.upsert({
    where: { key: "singleton" },
    update: {},
    create: { key: "singleton" },
  });
  const value = Number(settings.deliveryRatePerKg ?? 250);
  if (!Number.isFinite(value) || value <= 0) {
    throw new CheckoutError("Delivery rate per KG is not configured.", 400);
  }
  return round2(value);
}

/**
 * Delivery charge engine. We keep the existing region rules as a fallback, but the
 * project’s production shipping model is weight-based. When a cart/order has real
 * item weights, the server computes the charge from total weight × per-KG rate.
 */
export async function resolveDeliveryCharge(
  region: { country: string; city?: string | null },
  items?: WeightShippingItem[]
): Promise<DeliveryQuote> {
  const country = norm(region.country);
  const city = norm(region.city);
  const rules = await db.deliveryCharge.findMany({ where: { active: true } });

  const applyMatchedRate = async (
    rule: { charge: number } | null,
    matchedBy: DeliveryQuote["matchedBy"]
  ): Promise<DeliveryQuote> => {
    if (!rule) return { charge: 0, configured: false, matchedBy: "none" };

    if (items && items.length > 0) {
      const calculation = calculateWeightBasedShipping(items, rule.charge);
      return {
        charge: calculation.deliveryCharge,
        configured: true,
        matchedBy,
        totalWeightKg: calculation.totalWeightKg,
        deliveryRatePerKg: calculation.deliveryRatePerKg,
      };
    }

    return { charge: rule.charge, configured: true, matchedBy };
  };

  if (city) {
    const cityMatch = rules.find(
      (r) => norm(r.country) === country && norm(r.city) === city
    );
    if (cityMatch) return applyMatchedRate(cityMatch, "city");
  }

  const countryMatch = rules.find(
    (r) => norm(r.country) === country && !norm(r.city)
  );
  if (countryMatch) return applyMatchedRate(countryMatch, "country");

  const globalDefault = rules.find((r) => r.isDefault);
  if (globalDefault) return applyMatchedRate(globalDefault, "default");

  if (items && items.length > 0) {
    try {
      const deliveryRatePerKg = await getDeliveryRatePerKg();
      const calculation = calculateWeightBasedShipping(items, deliveryRatePerKg);
      return {
        charge: calculation.deliveryCharge,
        configured: true,
        matchedBy: "weight",
        totalWeightKg: calculation.totalWeightKg,
        deliveryRatePerKg: calculation.deliveryRatePerKg,
      };
    } catch (error) {
      if (error instanceof CheckoutError && region.country) {
        return { charge: 0, configured: false, matchedBy: "none" };
      }
      throw error;
    }
  }

  return { charge: 0, configured: false, matchedBy: "none" };
}

// ── Admin management (Phase 4, Chunk 3) ───────────────────────────────────

/** All delivery rules for the admin table (default first, then country/city). */
export async function listDeliveryCharges(): Promise<DeliveryCharge[]> {
  return db.deliveryCharge.findMany({
    orderBy: [{ isDefault: "desc" }, { country: "asc" }, { city: "asc" }],
  });
}

export async function createDeliveryCharge(
  data: DeliveryChargeCreateInput
): Promise<DeliveryCharge> {
  // Only one global default may exist — clear others when this one is default.
  return db.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.deliveryCharge.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.deliveryCharge.create({
      data: {
        country: data.country,
        city: data.city,
        charge: data.charge,
        isDefault: data.isDefault,
        active: data.active,
      },
    });
  });
}

export async function updateDeliveryCharge(
  id: string,
  data: DeliveryChargeUpdateInput
): Promise<DeliveryCharge> {
  const existing = await db.deliveryCharge.findUnique({ where: { id } });
  if (!existing) throw new CheckoutError("Delivery rule not found", 404);

  return db.$transaction(async (tx) => {
    if (data.isDefault === true) {
      await tx.deliveryCharge.updateMany({
        where: { isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
    }
    return tx.deliveryCharge.update({
      where: { id },
      data: {
        ...(data.country !== undefined ? { country: data.country } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.charge !== undefined ? { charge: data.charge } : {}),
        ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
        ...(data.active !== undefined ? { active: data.active } : {}),
      },
    });
  });
}

export async function deleteDeliveryCharge(id: string): Promise<void> {
  const existing = await db.deliveryCharge.findUnique({ where: { id } });
  if (!existing) throw new CheckoutError("Delivery rule not found", 404);
  await db.deliveryCharge.delete({ where: { id } });
}

