import { afterEach, describe, expect, it, vi } from "vitest";
import { CANONICAL_PRODUCTION_ORIGIN } from "@/lib/seo/siteUrl";
import type { OrderEmailData } from "./orderConfirmation";
import {
  buildCustomerConfirmation,
  buildStoreNotification,
  buildZellePlacementEmail,
} from "./orderConfirmation";

afterEach(() => {
  vi.unstubAllEnvs();
});

const data: OrderEmailData = {
  orderId: "EPH-TEST-1",
  items: [
    { sku: "GLP-3-15MG", name: "GLP-3", size: "15mg", qty: 2, unitPrice: 69.99 },
  ],
  subtotal: 139.98,
  shipping: 12,
  tax: 0,
  total: 151.98,
  customer: {
    firstName: "Ada",
    lastName: "Lovelace",
    email: "[email protected]",
    address1: "1 Lab St",
    city: "Denver",
    state: "CO",
    zip: "80014",
    country: "US",
  },
  siteName: "Elevate Precision Health",
};

describe("buildCustomerConfirmation", () => {
  it("addresses the customer and includes the order reference and total", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    const message = buildCustomerConfirmation(data);
    expect(message.to).toBe("[email protected]");
    expect(message.subject).toContain("EPH-TEST-1");
    expect(message.text).toContain("EPH-TEST-1");
    expect(message.text).toContain("$151.98");
    expect(message.html).toContain("GLP-3");
    expect(message.html).toContain(
      `${CANONICAL_PRODUCTION_ORIGIN}/images/logo.png`,
    );
    expect(message.html).toContain('alt="Elevate Precision Health"');
    expect(message.html).toContain("mailto:support@elevateprecisionhealth.com");
    expect(message.text).toContain("support@elevateprecisionhealth.com");
    expect(message.html).toContain("www.elevateprecisionhealth.com");
    expect(message.html).not.toContain("localhost");
  });

  it("shows BOGO free units on the line without changing the charged total", () => {
    const message = buildCustomerConfirmation({
      ...data,
      items: [
        {
          sku: "GLP-3-15MG",
          name: "GLP-3",
          size: "15mg",
          qty: 1,
          freeQty: 1,
          unitPrice: 69.99,
        },
      ],
      subtotal: 69.99,
      total: 81.99,
    });
    expect(message.text).toContain("x1 + 1 free");
    expect(message.text).toContain("$69.99");
    expect(message.html).toContain("1 + 1 free");
    expect(message.html).toContain("$69.99");
    expect(message.text).toContain("$81.99");
  });

  it("escapes HTML in customer-provided fields", () => {
    const message = buildCustomerConfirmation({
      ...data,
      customer: { ...data.customer, firstName: "<script>", lastName: "x" },
    });
    expect(message.html).not.toContain("<script>");
    expect(message.html).toContain("&lt;script&gt;");
  });
});

describe("buildZellePlacementEmail", () => {
  it("includes the order ID, amount due, and exact Zelle instructions", () => {
    const message = buildZellePlacementEmail(data);
    expect(message.to).toBe("[email protected]");
    expect(message.subject).toContain("order received");
    expect(message.subject).toContain("EPH-TEST-1");
    expect(message.text).toContain("EPH-TEST-1");
    expect(message.text).toContain("502-295-5792");
    expect(message.text).toContain(
      "Send payment by Zelle to 502-295-5792 and put your order ID in the memo/payment reference. We'll ship once the funds have cleared.",
    );
    expect(message.text).toContain("Open your banking app and choose Zelle.");
    expect(message.text).toContain("$151.98");
    expect(message.html).toContain("502-295-5792");
    expect(message.html).toContain("EPH-TEST-1");
    expect(message.html).not.toContain("Payment was approved");
  });
});

describe("buildStoreNotification", () => {
  it("targets the store address and identifies the buyer", () => {
    const message = buildStoreNotification(data, "[email protected]");
    expect(message.to).toBe("[email protected]");
    expect(message.subject).toContain("EPH-TEST-1");
    expect(message.text).toContain("[email protected]");
  });

  it("includes BOGO free units so the store ships the extra vials", () => {
    const message = buildStoreNotification(
      {
        ...data,
        items: [
          {
            sku: "GLP-3-15MG",
            name: "GLP-3",
            size: "15mg",
            qty: 2,
            freeQty: 2,
            unitPrice: 69.99,
          },
        ],
      },
      "[email protected]",
    );
    expect(message.text).toContain("x2 + 2 free");
    expect(message.html).toContain("2 + 2 free");
  });
});
