import { afterEach, describe, expect, it, vi } from "vitest";

describe("payment provider factory", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it("uses Zelle for checkout even when PAYMENT_PROVIDER=stripe", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("NEXT_PUBLIC_PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("NODE_ENV", "production");
    const { getCheckoutPaymentProvider, getPaymentProvider } = await import(
      "./index"
    );
    expect(getCheckoutPaymentProvider().name).toBe("zelle");
    expect(getPaymentProvider().name).toBe("zelle");
  });

  it("uses Zelle for checkout even when PAYMENT_PROVIDER=mock-hpp", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "mock-hpp");
    const { getCheckoutPaymentProvider } = await import("./index");
    expect(getCheckoutPaymentProvider().name).toBe("zelle");
  });

  it("still resolves Stripe by stored order provider name for refunds", async () => {
    const { getPaymentProviderByName, paymentProviderRequiresCard } =
      await import("./index");
    expect(getPaymentProviderByName("stripe").name).toBe("stripe");
    expect(getPaymentProviderByName("zelle").name).toBe("zelle");
    expect(paymentProviderRequiresCard("zelle")).toBe(false);
    expect(paymentProviderRequiresCard("stripe")).toBe(false);
    expect(paymentProviderRequiresCard("mock")).toBe(true);
  });
});
