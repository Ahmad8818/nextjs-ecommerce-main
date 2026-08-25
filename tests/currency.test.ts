import { describe, it, expect } from "vitest";
import { CURRENCY, formatCurrency } from "@/lib/currency";

// Currency is centralized (AD-5): PKR / ₨, no "$"/"USD" anywhere. These lock the
// formatting contract the whole UI depends on. Assertions avoid ICU-version-
// sensitive grouping (e.g. 6-digit South-Asian lakh grouping) and only check
// behaviour that is stable across ICU builds.

describe("CURRENCY config", () => {
  it("is PKR with the ₨ symbol", () => {
    expect(CURRENCY.code).toBe("PKR");
    expect(CURRENCY.symbol).toBe("₨");
  });
});

describe("formatCurrency", () => {
  it("prefixes the ₨ symbol and defaults to whole rupees", () => {
    expect(formatCurrency(500)).toBe("₨ 500");
  });

  it("groups thousands", () => {
    expect(formatCurrency(1500)).toBe("₨ 1,500");
  });

  it("can omit the symbol", () => {
    expect(formatCurrency(1500, CURRENCY, { withSymbol: false })).toBe("1,500");
  });

  it("supports explicit decimals", () => {
    expect(formatCurrency(12.5, CURRENCY, { decimals: 2 })).toBe("₨ 12.50");
  });

  it("rounds to whole rupees by default", () => {
    expect(formatCurrency(2499.6)).toBe("₨ 2,500");
  });

  it("coerces non-finite input to 0 instead of rendering NaN/Infinity", () => {
    expect(formatCurrency(Number.NaN)).toBe("₨ 0");
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe("₨ 0");
  });

  it("never emits a $ or USD", () => {
    const out = formatCurrency(1000);
    expect(out).not.toContain("$");
    expect(out).not.toContain("USD");
  });
});
