import {
  createBankfulHppProvider,
  createBankfulProvider,
  verifyBankfulTransaction,
} from "./bankful";
import { createMockHppProvider, createMockProvider } from "./mock";
import { createStripeProvider, verifyStripeCheckout } from "./stripe";
import { createZelleProvider } from "./zelle";
import { CHECKOUT_PAYMENT_PROVIDER } from "./zelleInstructions";
import type { PaymentProvider, PaymentVerification } from "./types";

const CARDLESS_PROVIDERS = new Set([
  "stripe",
  "bankful-hpp",
  "mock-hpp",
  "zelle",
]);

/**
 * New checkouts always use Zelle. Production Vercel still has
 * PAYMENT_PROVIDER=stripe; ignore it so customers cannot reach Stripe.
 */
export function getCheckoutPaymentProvider(): PaymentProvider {
  return createZelleProvider();
}

/**
 * Resolve a stored `orders.provider` for refunds/cancels of existing orders.
 * Stripe remains available so historical card orders can still be refunded.
 */
export function getPaymentProviderByName(name: string): PaymentProvider {
  const provider = name.trim().toLowerCase() || CHECKOUT_PAYMENT_PROVIDER;
  switch (provider) {
    case "zelle":
      return createZelleProvider();
    case "stripe":
      return createStripeProvider();
    case "bankful":
      return createBankfulProvider();
    case "bankful-hpp":
      return createBankfulHppProvider();
    case "mock-hpp":
      return createMockHppProvider();
    case "mock":
      return createMockProvider();
    default:
      throw new Error(`Unknown payment provider: ${provider}`);
  }
}

/** Always the checkout provider (Zelle). Do not use for historical refunds. */
export function getPaymentProvider(): PaymentProvider {
  return getCheckoutPaymentProvider();
}

export function paymentProviderRequiresCard(providerName: string): boolean {
  return !CARDLESS_PROVIDERS.has(providerName.toLowerCase());
}

export async function verifyPaymentTransaction(input: {
  orderId: string;
  transactionId: string;
  provider?: string;
}): Promise<PaymentVerification> {
  const name = (
    input.provider ?? CHECKOUT_PAYMENT_PROVIDER
  ).toLowerCase();

  if (name === "zelle") {
    return {
      verified: false,
      status: "pending",
      skipExpire: true,
      message: "Zelle payments are confirmed manually.",
    };
  }

  if (name === "stripe") {
    return verifyStripeCheckout(input);
  }

  if (name === "bankful" || name === "bankful-hpp") {
    return verifyBankfulTransaction(input);
  }

  return {
    verified: false,
    status: "unknown",
    message: `No payment verification for provider ${name}.`,
  };
}

export type {
  BillingInfo,
  CardInput,
  ChargeInput,
  CheckoutOutcome,
  OrderItem,
  PaymentProvider,
  PaymentVerification,
  RefundInput,
  RefundOutcome,
} from "./types";
