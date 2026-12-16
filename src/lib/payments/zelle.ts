import type {
  ChargeInput,
  CheckoutOutcome,
  PaymentProvider,
  RefundOutcome,
} from "./types";

/**
 * Manual Zelle: place the order in-app, then the customer pays outside the site.
 * No redirect, no card capture, no gateway API.
 */
export function createZelleProvider(): PaymentProvider {
  return {
    name: "zelle",
    async beginCheckout(input: ChargeInput): Promise<CheckoutOutcome> {
      return {
        kind: "awaiting_payment",
        orderId: input.orderId,
      };
    },
    async refund(): Promise<RefundOutcome> {
      return {
        ok: true,
        message: "Manual Zelle refund recorded.",
      };
    },
    async cancel(): Promise<RefundOutcome> {
      return {
        ok: true,
        message: "Manual Zelle order cancelled.",
      };
    },
  };
}
