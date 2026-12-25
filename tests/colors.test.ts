import { describe, it, expect } from "vitest";
import { groupColors, propagateColorFields, type NormalizedVariant } from "@/lib/services/pricing";

const variant = (over: Partial<NormalizedVariant>): NormalizedVariant => ({
  id: "v1", sizeId: null, sizeName: "M", color: "Black", colorHex: null,
  colorImage: null, sku: "SKU-1", price: 3500, weightKg: 0.5,
  effectivePrice: 3500, onSale: false, stockQuantity: 10, reservedQuantity: 0,
  availableQuantity: 10, lowStockThreshold: 5, active: true, inStock: true,
  stockStatus: "IN_STOCK", isSynthetic: false, ...over,
});

describe("groupColors", () => {
  it("groups sizes under one colour with image/hex and stock", () => {
    const colors = groupColors([
      variant({ id: "a", sizeName: "S", colorImage: "https://img/black.jpg", colorHex: "#111111" }),
      variant({ id: "b", sizeName: "M" }),
      variant({ id: "c", sizeName: "S", color: "White", inStock: false, availableQuantity: 0 }),
    ], "https://img/main.jpg");
    expect(colors).toHaveLength(2);
    expect(colors[0]).toMatchObject({ name: "Black", hex: "#111111", image: "https://img/black.jpg", inStock: true });
    expect(colors[0].sizes.map((s) => s.variantId)).toEqual(["a", "b"]);
    expect(colors[1]).toMatchObject({ name: "White", image: "https://img/main.jpg", inStock: false });
  });
  it("skips inactive and colourless variants", () => {
    expect(groupColors([variant({ active: false }), variant({ color: null })], null)).toEqual([]);
  });
});

describe("propagateColorFields", () => {
  it("fills image/hex across sizes of the same colour", () => {
    const out = propagateColorFields([
      { color: "Navy", colorImage: "https://img/navy.jpg", colorHex: "#000080", colorImagePublicId: "p1" },
      { color: "navy", colorImage: null, colorHex: null, colorImagePublicId: null },
      { color: "White", colorImage: null, colorHex: null, colorImagePublicId: null },
    ]);
    expect(out[1].colorImage).toBe("https://img/navy.jpg");
    expect(out[2].colorImage).toBeNull();
  });
});
