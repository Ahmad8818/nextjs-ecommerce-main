import { describe, it, expect, vi } from "vitest";

// order-service imports `@/lib/db` (Prisma) at module load; the state-machine
// functions under test are pure and never touch it, so we mock the db module to
// keep the test hermetic (no Prisma engine, no DATABASE_URL needed).
vi.mock("@/lib/db", () => ({ db: {} }));

import {
  canTransition,
  nextTransitions,
  customerCanCancel,
  customerCanReturn,
} from "@/lib/services/order-service";
import type { OrderStatus } from "@prisma/client";

// The order status state machine enforces the "no arbitrary transitions" rule
// (Order Rules). A wrong edge here would let, e.g., a delivered order be
// "un-shipped" or a cancelled order come back to life.

const ALL_STATUSES: OrderStatus[] = [
  "PENDING",
  "PAYMENT_PENDING",
  "PAYMENT_VERIFIED",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
  "PAYMENT_FAILED",
  "RETURN_REQUESTED",
  "RETURN_APPROVED",
  "RETURN_REJECTED",
  "REFUNDED",
];

const TERMINAL: OrderStatus[] = ["CANCELLED", "RETURN_REJECTED", "REFUNDED"];

describe("canTransition", () => {
  it("allows valid forward transitions", () => {
    expect(canTransition("PENDING", "PAYMENT_VERIFIED")).toBe(true);
    expect(canTransition("PENDING", "CANCELLED")).toBe(true);
    expect(canTransition("SHIPPED", "DELIVERED")).toBe(true);
    expect(canTransition("DELIVERED", "RETURN_REQUESTED")).toBe(true);
    expect(canTransition("RETURN_APPROVED", "REFUNDED")).toBe(true);
    expect(canTransition("PAYMENT_FAILED", "PAYMENT_PENDING")).toBe(true);
  });

  it("rejects backward / illegal transitions", () => {
    expect(canTransition("DELIVERED", "SHIPPED")).toBe(false);
    expect(canTransition("DELIVERED", "PENDING")).toBe(false);
    expect(canTransition("PAYMENT_VERIFIED", "PENDING")).toBe(false);
  });

  it("treats CANCELLED and REFUNDED as terminal (no way back)", () => {
    expect(canTransition("CANCELLED", "PENDING")).toBe(false);
    expect(canTransition("CANCELLED", "CONFIRMED")).toBe(false);
    expect(canTransition("REFUNDED", "PENDING")).toBe(false);
  });
});

describe("nextTransitions", () => {
  it("returns exactly the allowed set for a delivered order", () => {
    expect(nextTransitions("DELIVERED")).toEqual(["RETURN_REQUESTED"]);
  });

  it("returns the pending order's fan-out including cancel", () => {
    const next = nextTransitions("PENDING");
    expect(next).toContain("PAYMENT_VERIFIED");
    expect(next).toContain("CANCELLED");
  });

  it("returns an empty list for terminal states", () => {
    for (const s of TERMINAL) {
      expect(nextTransitions(s)).toEqual([]);
    }
  });

  it("never allows a self-transition, and every target is a real status", () => {
    for (const from of ALL_STATUSES) {
      const targets = nextTransitions(from);
      expect(targets).not.toContain(from); // no self-loops
      for (const to of targets) {
        expect(ALL_STATUSES).toContain(to); // no typo'd / unknown targets
      }
    }
  });
});

describe("customer action rules", () => {
  it("permits cancellation only while PENDING or PAYMENT_PENDING", () => {
    expect(customerCanCancel("PENDING")).toBe(true);
    expect(customerCanCancel("PAYMENT_PENDING")).toBe(true);
    expect(customerCanCancel("CONFIRMED")).toBe(false);
    expect(customerCanCancel("SHIPPED")).toBe(false);
    expect(customerCanCancel("DELIVERED")).toBe(false);
  });

  it("permits a return request only from DELIVERED", () => {
    expect(customerCanReturn("DELIVERED")).toBe(true);
    expect(customerCanReturn("SHIPPED")).toBe(false);
    expect(customerCanReturn("PENDING")).toBe(false);
    expect(customerCanReturn("RETURN_REQUESTED")).toBe(false);
  });
});
