import { describe, expect, it } from "vitest";
import { createZelleProvider } from "./zelle";
import type { ChargeInput } from "./types";

function chargeInput(): ChargeInput {
  return {
    orderId: "EPH-ZELLE-1",
    amount: 81.99,
    currency: "USD",
    billing: {
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      address1: "1 Lab St",
      city: "Louisville",
      state: "KY",
      zip: "40202",
      country: "US",
    },
    items: [
      {
        sku: "GLP-3-10MG",
        name: "GLP-3",
        size: "10mg",
        qty: 1,
        unitPrice: 69.99,
      },
    ],
    lookupToken: "token",
  };
}

describe("createZelleProvider", () => {
  it("returns awaiting_payment without a redirect or card charge", async () => {
    const provider = createZelleProvider();
    expect(provider.name).toBe("zelle");
    const outcome = await provider.beginCheckout(chargeInput());
    expect(outcome).toEqual({
      kind: "awaiting_payment",
      orderId: "EPH-ZELLE-1",
    });
  });

  it("records refunds and cancels locally with no gateway call", async () => {
    const provider = createZelleProvider();
    await expect(
      provider.refund!({
        orderId: "EPH-ZELLE-1",
        transactionId: "",
        amount: 81.99,
        currency: "USD",
      }),
    ).resolves.toMatchObject({ ok: true });
    await expect(
      provider.cancel!({ orderId: "EPH-ZELLE-1", transactionId: "" }),
    ).resolves.toMatchObject({ ok: true });
  });
});
