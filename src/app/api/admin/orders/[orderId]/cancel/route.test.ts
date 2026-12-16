import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderRecord } from "@/lib/orders/types";
import { resetMemoryRateLimits } from "@/lib/security/rateLimit";

const assertAdminApiSession = vi.fn();
const getOrder = vi.fn();
const updateStatus = vi.fn();
const releaseReservations = vi.fn();
const cancelProvider = vi.fn();
const enqueueOrderCancelled = vi.fn();
const writeAuditLog = vi.fn();

vi.mock("@/lib/admin/auth", () => ({
  assertAdminApiSession: () => assertAdminApiSession(),
}));

vi.mock("@/lib/orders", () => ({
  getOrderStore: () => ({
    name: "memory",
    get: (orderId: string) => getOrder(orderId),
    updateStatus: (...args: unknown[]) => updateStatus(...args),
    save: async () => {},
    list: async () => [],
  }),
}));

vi.mock("@/lib/inventory/reservations", () => ({
  releaseReservations: (...args: unknown[]) => releaseReservations(...args),
}));

vi.mock("@/lib/payments", () => ({
  getPaymentProviderByName: () => ({
    name: "stripe",
    cancel: (...args: unknown[]) => cancelProvider(...args),
  }),
}));

vi.mock("@/lib/outbox/enqueue", () => ({
  enqueueOrderCancelled: (...args: unknown[]) =>
    enqueueOrderCancelled(...args),
}));

vi.mock("@/lib/security/audit", () => ({
  writeAuditLog: (...args: unknown[]) => writeAuditLog(...args),
}));

function makeOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    orderId: "EPH-ZELLE-1",
    createdAt: new Date().toISOString(),
    provider: "zelle",
    status: "pending",
    paymentStatus: "pending",
    fulfillmentStatus: "unfulfilled",
    items: [
      { sku: "SKU1", name: "Test", size: "10mg", qty: 1, unitPrice: 50 },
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
    ...overrides,
  };
}

describe("POST /api/admin/orders/[orderId]/cancel", () => {
  beforeEach(() => {
    assertAdminApiSession.mockResolvedValue(true);
    getOrder.mockReset();
    updateStatus.mockReset().mockResolvedValue(undefined);
    releaseReservations.mockReset().mockResolvedValue(undefined);
    cancelProvider.mockReset();
    enqueueOrderCancelled.mockReset().mockResolvedValue(undefined);
    writeAuditLog.mockReset().mockResolvedValue(undefined);
    resetMemoryRateLimits();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it("returns 401 when the admin session is missing", async () => {
    assertAdminApiSession.mockResolvedValue(false);
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/orders/EPH-ZELLE-1/cancel", {
        method: "POST",
      }),
      { params: Promise.resolve({ orderId: "EPH-ZELLE-1" }) },
    );
    expect(response.status).toBe(401);
  });

  it("cancels a pending Zelle order without inventory or gateway calls", async () => {
    getOrder.mockResolvedValue(makeOrder());
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/orders/EPH-ZELLE-1/cancel", {
        method: "POST",
      }),
      { params: Promise.resolve({ orderId: "EPH-ZELLE-1" }) },
    );
    expect(response.status).toBe(200);
    expect(releaseReservations).not.toHaveBeenCalled();
    expect(cancelProvider).not.toHaveBeenCalled();
    expect(updateStatus).toHaveBeenCalledWith(
      "EPH-ZELLE-1",
      expect.objectContaining({
        paymentStatus: "cancelled",
        fulfillmentStatus: "cancelled",
      }),
    );
    expect(enqueueOrderCancelled).toHaveBeenCalledWith("EPH-ZELLE-1");
  });

  it("releases reservations for unpaid Stripe orders", async () => {
    getOrder.mockResolvedValue(
      makeOrder({
        provider: "stripe",
        transactionId: "cs_test_1",
      }),
    );
    cancelProvider.mockResolvedValue({ ok: true });
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/orders/EPH-ZELLE-1/cancel", {
        method: "POST",
      }),
      { params: Promise.resolve({ orderId: "EPH-ZELLE-1" }) },
    );
    expect(response.status).toBe(200);
    expect(cancelProvider).toHaveBeenCalled();
    expect(releaseReservations).toHaveBeenCalledWith("EPH-ZELLE-1");
  });
});
