import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OrderRecord } from "@/lib/orders/types";
import { resetMemoryRateLimits } from "@/lib/security/rateLimit";

const assertAdminApiSession = vi.fn();
const getOrder = vi.fn();
const updateStatus = vi.fn();
const confirmPaid = vi.hoisted(() => vi.fn());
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

vi.mock("@/lib/payments/confirmManualPaidOrder", () => ({
  confirmManualPaidOrder: (...args: unknown[]) => confirmPaid(...args),
}));

vi.mock("@/lib/outbox/enqueue", () => ({
  enqueueOrderPaid: vi.fn(),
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

describe("POST /api/admin/orders/[orderId]/paid", () => {
  beforeEach(() => {
    assertAdminApiSession.mockResolvedValue(true);
    getOrder.mockReset();
    updateStatus.mockReset();
    confirmPaid.mockReset();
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
      new Request("http://localhost/api/admin/orders/EPH-ZELLE-1/paid", {
        method: "POST",
      }),
      { params: Promise.resolve({ orderId: "EPH-ZELLE-1" }) },
    );
    expect(response.status).toBe(401);
  });

  it("rejects non-Zelle orders", async () => {
    getOrder.mockResolvedValue(makeOrder({ provider: "stripe" }));
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/orders/EPH-ZELLE-1/paid", {
        method: "POST",
      }),
      { params: Promise.resolve({ orderId: "EPH-ZELLE-1" }) },
    );
    expect(response.status).toBe(400);
    expect(confirmPaid).not.toHaveBeenCalled();
  });

  it("marks a pending Zelle order paid", async () => {
    getOrder.mockResolvedValue(makeOrder());
    confirmPaid.mockResolvedValue({ outcome: "approved" });
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/orders/EPH-ZELLE-1/paid", {
        method: "POST",
      }),
      { params: Promise.resolve({ orderId: "EPH-ZELLE-1" }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { ok: boolean; already: boolean };
    expect(body).toEqual({ ok: true, paymentStatus: "approved", already: false });
    expect(writeAuditLog).toHaveBeenCalled();
  });

  it("is idempotent when already approved", async () => {
    getOrder.mockResolvedValue(
      makeOrder({ paymentStatus: "approved", status: "approved" }),
    );
    confirmPaid.mockResolvedValue({ outcome: "already" });
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/orders/EPH-ZELLE-1/paid", {
        method: "POST",
      }),
      { params: Promise.resolve({ orderId: "EPH-ZELLE-1" }) },
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { already: boolean };
    expect(body.already).toBe(true);
  });
});
