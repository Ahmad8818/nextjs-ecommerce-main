import { describe, expect, it, vi } from "vitest";
import {
  calculateWeightBasedShipping,
  sanitizeWeightKg,
  normalizeWeightEntry,
  resolveDeliveryCharge,
} from "@/lib/services/delivery-service";

vi.mock("@/lib/db", () => ({
  db: {
    deliveryCharge: {
      findMany: vi.fn(),
    },
    storeSettings: {
      upsert: vi.fn(),
    },
  },
}));

import { db } from "@/lib/db";

describe("weight-based shipping", () => {
  it("calculates simple per-kg pricing", () => {
    expect(calculateWeightBasedShipping([{ quantity: 1, weightKg: 0.1 }], 250)).toEqual({
      totalWeightKg: 0.1,
      deliveryRatePerKg: 250,
      deliveryCharge: 25,
    });

    expect(calculateWeightBasedShipping([{ quantity: 1, weightKg: 0.7 }], 250)).toEqual({
      totalWeightKg: 0.7,
      deliveryRatePerKg: 250,
      deliveryCharge: 175,
    });

    expect(calculateWeightBasedShipping([{ quantity: 2, weightKg: 0.7 }], 250)).toEqual({
      totalWeightKg: 1.4,
      deliveryRatePerKg: 250,
      deliveryCharge: 350,
    });

    expect(calculateWeightBasedShipping([{ quantity: 1, weightKg: 1.9 }], 250)).toEqual({
      totalWeightKg: 1.9,
      deliveryRatePerKg: 250,
      deliveryCharge: 475,
    });
  });

  it("sums multiple products and quantities correctly", () => {
    const result = calculateWeightBasedShipping(
      [
        { quantity: 2, weightKg: 0.7 },
        { quantity: 1, weightKg: 0.5 },
      ],
      250
    );

    expect(result.totalWeightKg).toBe(1.9);
    expect(result.deliveryCharge).toBe(475);
  });

  it("rejects invalid or tampered values", () => {
    expect(() => calculateWeightBasedShipping([{ quantity: 0, weightKg: 0.7 }], 250)).toThrow();
    expect(() => calculateWeightBasedShipping([{ quantity: -1, weightKg: 0.7 }], 250)).toThrow();
    expect(() => calculateWeightBasedShipping([{ quantity: 1, weightKg: -0.5 }], 250)).toThrow();
    expect(() => calculateWeightBasedShipping([{ quantity: 1, weightKg: 0 }], 250)).toThrow();
    expect(() => calculateWeightBasedShipping([{ quantity: 1, weightKg: NaN }], 250)).toThrow();
    expect(() => calculateWeightBasedShipping([{ quantity: 1, weightKg: 0.7 }], 0)).toThrow();
    expect(() => calculateWeightBasedShipping([{ quantity: 1, weightKg: 0.7 }], -10)).toThrow();
  });

  it("sanitizes weight inputs consistently", () => {
    expect(sanitizeWeightKg("0.700")).toBe(0.7);
    expect(sanitizeWeightKg("1.234567")).toBe(1.235);
    expect(normalizeWeightEntry(0.7)).toBe(0.7);
    expect(normalizeWeightEntry("0.70")).toBe(0.7);
  });

  it("multiplies the matched city rate by cart weight and quantity, not a flat fee", async () => {
    vi.mocked(db.deliveryCharge.findMany).mockResolvedValue([
      {
        id: "city-fsd",
        country: "PK",
        city: "Faisalabad",
        charge: 150,
        isDefault: false,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const result = await resolveDeliveryCharge(
      { country: "PK", city: "Faisalabad" },
      [{ quantity: 1, weightKg: 1.5 }]
    );

    expect(result.charge).toBe(225);
    expect(result.matchedBy).toBe("city");
    expect(result.configured).toBe(true);
    expect(result.totalWeightKg).toBe(1.5);
    expect(result.deliveryRatePerKg).toBe(150);
  });
});
