import type { DeliveryCharge } from "@prisma/client";
import { db } from "@/lib/db";
import { CheckoutError } from "@/lib/services/order-service";
import type {
  DeliveryChargeCreateInput,
  DeliveryChargeUpdateInput,
} from "@/lib/validations/store";

/**
 * Delivery charge engine (Phase 3). Resolves the shipping fee for a destination
 * from admin-managed DeliveryCharge rows. NEVER trust a client-sent delivery
 * value — the checkout/order services call this server-side (Security Rules).
 *
 * Resolution precedence (first active match wins):
 *   1. exact country + city
 *   2. country-level rule (no city)
 *   3. global default (isDefault)
 *   4. none configured → 0 (free) with `configured: false`
 */

export interface DeliveryQuote {
  charge: number;
  /** Whether an admin-configured rule matched (vs. the free fallback). */
  configured: boolean;
  matchedBy: "city" | "country" | "default" | "none";
}

const norm = (s?: string | null) => (s ?? "").trim().toLowerCase();

export async function resolveDeliveryCharge(region: {
  country: string;
  city?: string | null;
}): Promise<DeliveryQuote> {
  const country = norm(region.country);
  const city = norm(region.city);

  // Bounded fetch — delivery rules are a small admin-managed set.
  const rules = await db.deliveryCharge.findMany({ where: { active: true } });

  if (city) {
    const cityMatch = rules.find(
      (r) => norm(r.country) === country && norm(r.city) === city
    );
    if (cityMatch) {
      return { charge: cityMatch.charge, configured: true, matchedBy: "city" };
    }
  }

  const countryMatch = rules.find(
    (r) => norm(r.country) === country && !norm(r.city)
  );
  if (countryMatch) {
    return { charge: countryMatch.charge, configured: true, matchedBy: "country" };
  }

  const globalDefault = rules.find((r) => r.isDefault);
  if (globalDefault) {
    return { charge: globalDefault.charge, configured: true, matchedBy: "default" };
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

