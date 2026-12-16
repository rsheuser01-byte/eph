import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const enqueueOrderPlaced = vi.fn();
const enqueueOrderPaid = vi.fn();

vi.mock("@/lib/outbox/enqueue", () => ({
  enqueueOrderPlaced: (...args: unknown[]) => enqueueOrderPlaced(...args),
  enqueueOrderPaid: (...args: unknown[]) => enqueueOrderPaid(...args),
}));

vi.mock("@/lib/abandonedCart/service", () => ({
  linkSavedCartToCheckout: vi.fn().mockResolvedValue(undefined),
}));

describe("POST /api/checkout Zelle", () => {
  let dir: string;

  afterEach(async () => {
    vi.unstubAllEnvs();
    vi.resetModules();
    enqueueOrderPlaced.mockReset();
    enqueueOrderPaid.mockReset();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("places a pending Zelle order even when PAYMENT_PROVIDER=stripe", async () => {
    dir = await mkdtemp(join(tmpdir(), "eph-checkout-"));
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("NEXT_PUBLIC_PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("TAX_PROVIDER", "mock");
    vi.stubEnv("ORDER_STORE", "file");
    vi.stubEnv("ORDER_STORE_FILE", join(dir, "orders.json"));
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    enqueueOrderPlaced.mockResolvedValue(undefined);
    enqueueOrderPaid.mockResolvedValue(undefined);

    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{ slug: "glp-3", size: "10mg", qty: 1 }],
          researchUseAcknowledged: true,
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
        }),
      }),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      status: string;
      orderId: string;
      lookupToken: string;
    };
    expect(body.status).toBe("awaiting_payment");
    expect(body.orderId).toMatch(/^EPH-/);
    expect(body.lookupToken.length).toBeGreaterThan(20);
    expect(enqueueOrderPlaced).toHaveBeenCalledWith(body.orderId);
    expect(enqueueOrderPaid).not.toHaveBeenCalled();

    const { getOrderStore } = await import("@/lib/orders");
    const saved = await getOrderStore().get(body.orderId);
    expect(saved?.provider).toBe("zelle");
    expect(saved?.paymentStatus).toBe("pending");
  });
});
