import { products } from "@/data/products";
import { kitPriceKey } from "./public";
import { KIT_VARIANTS } from "./variants";

/**
 * Supplier cost in USD for 10 vials of a live catalog variant.
 * Admin reference and eligibility matching only — kit list price is
 * multiplier × the current single-vial site price, not this cost.
 * Server-only — never import this module from client components.
 */
const SUPPLIER_COST_BY_KEY: Record<string, number> = {
  "glp-3::10mg": 46,
  "glp-3::15mg": 65,
  "glp-3::30mg": 115,
  "glp-3::60mg": 210,
  "glp-2::30mg": 72,
  "glp-2::60mg": 137,
  "mots-c::10mg": 52,
  "mots-c::20mg": 83,
  "ss-31::10mg": 68,
  "tesamorelin::5mg": 82,
  "tesamorelin::10mg": 142,
  "semax::10mg": 45,
  "mt-2::10mg": 45,
  "pt-141::10mg": 50,
  "nad::100mg": 30,
  "nad::500mg": 45,
  "nad::1000mg": 63,
  "5-amino-1mq::50mg": 85,
  "wolverine-blend::20mg": 142,
  "glow-blend::70mg": 149,
  "klow-blend::80mg": 167,
  "kpv::10mg": 48,
  "cjc-ipa::10mg": 81,
};

export type KitCostEntry = {
  slug: string;
  size: string;
  cost: number;
};

export function supplierKitCost(slug: string, size: string): number | undefined {
  const cost = SUPPLIER_COST_BY_KEY[kitPriceKey(slug, size)];
  return typeof cost === "number" ? cost : undefined;
}

export function kitCostEntries(): KitCostEntry[] {
  return KIT_VARIANTS.map((entry) => {
    const cost = supplierKitCost(entry.slug, entry.size);
    if (cost === undefined) {
      throw new Error(
        `Missing supplier kit cost for ${entry.slug} ${entry.size}`,
      );
    }
    return { slug: entry.slug, size: entry.size, cost };
  });
}

/** Live catalog variants with no matching supplier 10-vial cost. */
export function unmatchedCatalogVariants(): Array<{
  slug: string;
  name: string;
  size: string;
}> {
  const unmatched: Array<{ slug: string; name: string; size: string }> = [];
  for (const product of products) {
    for (const variant of product.variants) {
      if (supplierKitCost(product.slug, variant.size) === undefined) {
        unmatched.push({
          slug: product.slug,
          name: product.name,
          size: variant.size,
        });
      }
    }
  }
  return unmatched;
}
