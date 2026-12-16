import { describe, expect, it } from "vitest";
import { computeDiscount } from "@/lib/promo/applyPromo";
import { buildOrder } from "@/lib/checkout/order";
import { stockItemsFromOrder } from "@/lib/inventory";
import { applyBogoToItems } from "@/lib/checkout/bogo";
import { unmatchedCatalogVariants } from "./costs";
import {
  computeKitPerVialPrice,
  computeKitPrice,
  DEFAULT_KIT_MULTIPLIER,
  kitUnitPrice,
  parseKitMultiplier,
} from "./pricing";
import { KIT_VIAL_COUNT } from "./public";
import { KIT_VARIANTS, isKitEligible } from "./variants";

describe("kit price math", () => {
  it("rounds multiplier × cost to two decimals", () => {
    expect(computeKitPrice(46, 4.25)).toBe(195.5);
    expect(computeKitPrice(65, 4.25)).toBe(276.25);
    expect(computeKitPrice(45, 4.25)).toBe(191.25);
    expect(computeKitPrice(81, 3.5)).toBe(283.5);
  });

  it("uses 4.25 when the multiplier is omitted", () => {
    expect(computeKitPrice(50)).toBe(212.5);
    expect(kitUnitPrice("pt-141", "10mg")).toBe(212.5);
  });

  it("exposes a per-vial equivalent", () => {
    expect(computeKitPerVialPrice(195.5)).toBe(19.55);
  });
});

describe("parseKitMultiplier", () => {
  it("accepts values in 1.0–10.0", () => {
    expect(parseKitMultiplier(3.5)).toEqual({ ok: true, value: 3.5 });
    expect(parseKitMultiplier("4.25")).toEqual({ ok: true, value: 4.25 });
    expect(parseKitMultiplier(1)).toEqual({ ok: true, value: 1 });
    expect(parseKitMultiplier(10)).toEqual({ ok: true, value: 10 });
  });

  it("rejects out-of-range and non-numeric values", () => {
    expect(parseKitMultiplier(0.9).ok).toBe(false);
    expect(parseKitMultiplier(10.01).ok).toBe(false);
    expect(parseKitMultiplier("nope").ok).toBe(false);
  });
});

describe("catalog matching", () => {
  it("only offers kits for live variants with a supplier cost", () => {
    expect(isKitEligible("glp-3", "15mg")).toBe(true);
    expect(isKitEligible("glp-3", "999mg")).toBe(false);
    expect(KIT_VARIANTS.length).toBeGreaterThan(10);
  });

  it("has no unmatched live catalog variants", () => {
    expect(unmatchedCatalogVariants()).toEqual([]);
  });
});

describe("buildOrder kits", () => {
  it("prices a kit from supplier cost × multiplier and ignores client unitPrice", () => {
    const result = buildOrder(
      [
        {
          slug: "glp-3",
          size: "15mg",
          qty: 1,
          pack: "kit",
          unitPrice: 1,
        },
      ],
      { kitMultiplier: 4.25, bogoEnabled: true },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items[0]?.unitPrice).toBe(276.25);
      expect(result.items[0]?.pack).toBe("kit");
      expect(result.items[0]?.qty).toBe(1);
      expect(result.subtotal).toBe(276.25);
    }
  });

  it("never attaches BOGO free units to kit lines", () => {
    const result = buildOrder(
      [{ slug: "nad", size: "100mg", qty: 2, pack: "kit" }],
      { kitMultiplier: DEFAULT_KIT_MULTIPLIER, bogoEnabled: true },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items[0]?.freeQty).toBe(0);
      expect(result.items[0]?.qty).toBe(2);
      expect(result.subtotal).toBe(127.5 * 2);
    }
  });

  it("recomputes kit price when the multiplier changes", () => {
    const atDefault = buildOrder(
      [{ slug: "ss-31", size: "10mg", qty: 1, pack: "kit" }],
      { kitMultiplier: 4.25 },
    );
    const atLower = buildOrder(
      [{ slug: "ss-31", size: "10mg", qty: 1, pack: "kit" }],
      { kitMultiplier: 3.5 },
    );
    expect(atDefault.ok && atLower.ok).toBe(true);
    if (atDefault.ok && atLower.ok) {
      expect(atDefault.items[0]?.unitPrice).toBe(289);
      expect(atLower.items[0]?.unitPrice).toBe(238);
      expect(atLower.subtotal).not.toBe(atDefault.subtotal);
    }
  });

  it("still applies promo math to the paid kit subtotal", () => {
    const result = buildOrder(
      [{ slug: "pt-141", size: "10mg", qty: 1, pack: "kit" }],
      { kitMultiplier: 4.25, bogoEnabled: true },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items[0]?.freeQty).toBe(0);
      expect(computeDiscount({ code: "SAVE20", percentOff: 20, active: true, firstOrderOnly: false, label: "20%" }, result.subtotal)).toBe(42.5);
    }
  });

  it("rejects kits for unmatched sizes", () => {
    const result = buildOrder([{ slug: "glp-3", size: "999mg", qty: 1, pack: "kit" }]);
    expect(result.ok).toBe(false);
  });

  it("leaves single-vial BOGO and list prices unchanged", () => {
    const result = buildOrder([{ slug: "glp-3", size: "15mg", qty: 1 }], {
      bogoEnabled: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.items[0]?.unitPrice).toBe(99.99);
      expect(result.items[0]?.freeQty).toBe(1);
      expect(result.items[0]?.pack).toBe("single");
    }
  });
});

describe("kit inventory", () => {
  it("consumes 10 vials per kit and ignores freeQty on kit lines", () => {
    expect(
      stockItemsFromOrder([
        {
          sku: "GLP-3-15MG",
          name: "GLP-3",
          size: "15mg",
          qty: 2,
          pack: "kit",
          freeQty: 2,
          unitPrice: 276.25,
        },
      ]),
    ).toEqual([{ sku: "GLP-3-15MG", qty: 2 * KIT_VIAL_COUNT }]);
  });

  it("still includes BOGO free units for singles", () => {
    expect(
      stockItemsFromOrder([
        {
          sku: "GLP-3-15MG",
          name: "GLP-3",
          size: "15mg",
          qty: 1,
          pack: "single",
          freeQty: 1,
          unitPrice: 99.99,
        },
      ]),
    ).toEqual([{ sku: "GLP-3-15MG", qty: 2 }]);
  });
});

describe("applyBogoToItems kits", () => {
  it("forces freeQty 0 on kit lines even when BOGO is on", () => {
    const items = applyBogoToItems(
      [
        {
          sku: "NAD-100MG",
          name: "NAD+",
          size: "100mg",
          qty: 3,
          pack: "kit",
          unitPrice: 127.5,
        },
      ],
      true,
    );
    expect(items[0]?.freeQty).toBe(0);
  });
});
