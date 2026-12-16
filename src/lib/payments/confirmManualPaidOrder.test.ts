import { describe, expect, it, vi } from "vitest";
import type { OrderRecord } from "@/lib/orders/types";
import { confirmManualPaidOrder } from "./confirmManualPaidOrder";

function makeOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    orderId: "EPH-ZELLE-1",
    createdAt: new Date().toISOString(),
    provider: "zelle",
    status: "pending",
    paymentStatus: "pending",
    fulfillmentStatus: "unfulfilled",
    items: [
      {
        sku: "SKU1",
        name: "Test",
        size: "10mg",
        qty: 1,
        freeQty: 1,
        unitPrice: 50,
      },
    ],
    subtotal: 50,
    shipping: 0,
    tax: 0,
    discount: 0,
    total: 50,
    currency: "USD",
    customer: {
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      address1: "1 Lab St",
      city: "Louisville",
      state: "KY",
      zip: "40202",
      country: "US",
    },
    refundedAmount: 0,
    lookupToken: "lookup-token",
    ...overrides,
  };
}

describe("confirmManualPaidOrder", () => {
  it("is a no-op when the order is already approved", async () => {
    const createStock = vi.fn();
    const commitStock = vi.fn();
    const enqueuePaid = vi.fn();
    const result = await confirmManualPaidOrder(
      makeOrder({ paymentStatus: "approved", status: "approved" }),
      {
        orderStore: {
          name: "memory",
          async get() {
            return null;
          },
          async save() {},
          async list() {
            return [];
          },
        },
        createStock,
        commitStock,
        enqueuePaid,
      },
    );
    expect(result).toEqual({ outcome: "already" });
    expect(createStock).not.toHaveBeenCalled();
    expect(commitStock).not.toHaveBeenCalled();
    expect(enqueuePaid).not.toHaveBeenCalled();
  });

  it("creates then commits stock, approves, and enqueues paid", async () => {
    const order = makeOrder();
    const orders = new Map([[order.orderId, order]]);
    const createStock = vi.fn().mockResolvedValue(undefined);
    const commitStock = vi.fn().mockResolvedValue(undefined);
    const enqueuePaid = vi.fn().mockResolvedValue(undefined);

    const result = await confirmManualPaidOrder(order, {
      orderStore: {
        name: "memory",
        async get(id) {
          return orders.get(id) ?? null;
        },
        async save() {},
        async list() {
          return [...orders.values()];
        },
        async updateStatus(id, patch): Promise<OrderRecord | null> {
          const current = orders.get(id)!;
          const next: OrderRecord = {
            ...current,
            status: patch.paymentStatus ?? current.paymentStatus,
            paymentStatus: patch.paymentStatus ?? current.paymentStatus,
          };
          orders.set(id, next);
          return next;
        },
      },
      createStock,
      commitStock,
      enqueuePaid,
    });

    expect(result).toEqual({ outcome: "approved" });
    expect(createStock).toHaveBeenCalledTimes(1);
    expect(commitStock).toHaveBeenCalledWith("EPH-ZELLE-1");
    expect(enqueuePaid).toHaveBeenCalledWith("EPH-ZELLE-1");
    expect(orders.get("EPH-ZELLE-1")?.paymentStatus).toBe("approved");
  });

  it("flags review_required when inventory commit fails", async () => {
    const order = makeOrder();
    const orders = new Map([[order.orderId, order]]);
    const result = await confirmManualPaidOrder(order, {
      orderStore: {
        name: "memory",
        async get(id) {
          return orders.get(id) ?? null;
        },
        async save() {},
        async list() {
          return [...orders.values()];
        },
        async updateStatus(id, patch): Promise<OrderRecord | null> {
          const current = orders.get(id)!;
          const next: OrderRecord = {
            ...current,
            status: patch.paymentStatus ?? current.paymentStatus,
            paymentStatus: patch.paymentStatus ?? current.paymentStatus,
          };
          orders.set(id, next);
          return next;
        },
      },
      createStock: async () => {
        throw new Error("Insufficient stock for SKU1.");
      },
      commitStock: vi.fn(),
      enqueuePaid: vi.fn(),
      logSecurityEvent: vi.fn(),
    });

    expect(result).toEqual({ outcome: "inventory" });
    expect(orders.get("EPH-ZELLE-1")?.paymentStatus).toBe("review_required");
  });

  it("rejects orders that are not pending", async () => {
    const result = await confirmManualPaidOrder(
      makeOrder({ paymentStatus: "cancelled", status: "cancelled" }),
      {
        orderStore: {
          name: "memory",
          async get() {
            return null;
          },
          async save() {},
          async list() {
            return [];
          },
        },
        enqueuePaid: vi.fn(),
        createStock: vi.fn(),
        commitStock: vi.fn(),
      },
    );
    expect(result).toEqual({
      outcome: "invalid_status",
      paymentStatus: "cancelled",
    });
  });
});
