import { describe, expect, it } from "vitest";
import { kitCostEntries, supplierKitCost, unmatchedCatalogVariants } from "./costs";
import { kitPriceKey } from "./public";
import { KIT_VARIANTS } from "./variants";

describe("supplier kit costs", () => {
  it("covers every public kit variant and no extras", () => {
    const fromVariants = KIT_VARIANTS.map((entry) =>
      kitPriceKey(entry.slug, entry.size),
    ).sort();
    const fromCosts = kitCostEntries()
      .map((entry) => kitPriceKey(entry.slug, entry.size))
      .sort();
    expect(fromCosts).toEqual(fromVariants);
  });

  it("does not invent costs for unknown sizes", () => {
    expect(supplierKitCost("glp-3", "5mg")).toBeUndefined();
    expect(supplierKitCost("bac", "10ml")).toBeUndefined();
  });

  it("matches Retatrutide / Tirzepatide / blend strengths on the site", () => {
    expect(supplierKitCost("glp-3", "10mg")).toBe(46);
    expect(supplierKitCost("glp-2", "30mg")).toBe(72);
    expect(supplierKitCost("wolverine-blend", "20mg")).toBe(142);
    expect(supplierKitCost("glow-blend", "70mg")).toBe(149);
    expect(supplierKitCost("klow-blend", "80mg")).toBe(167);
    expect(supplierKitCost("cjc-ipa", "10mg")).toBe(81);
  });

  it("leaves no live catalog variant without a kit", () => {
    expect(unmatchedCatalogVariants()).toEqual([]);
  });
});
