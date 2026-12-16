import { kitPriceKey } from "./public";

/** Live catalog variants that have a matching supplier 10-vial cost. */
export const KIT_VARIANTS: ReadonlyArray<{ slug: string; size: string }> = [
  { slug: "glp-3", size: "10mg" },
  { slug: "glp-3", size: "15mg" },
  { slug: "glp-3", size: "30mg" },
  { slug: "glp-3", size: "60mg" },
  { slug: "glp-2", size: "30mg" },
  { slug: "glp-2", size: "60mg" },
  { slug: "mots-c", size: "10mg" },
  { slug: "mots-c", size: "20mg" },
  { slug: "ss-31", size: "10mg" },
  { slug: "tesamorelin", size: "5mg" },
  { slug: "tesamorelin", size: "10mg" },
  { slug: "semax", size: "10mg" },
  { slug: "mt-2", size: "10mg" },
  { slug: "pt-141", size: "10mg" },
  { slug: "nad", size: "100mg" },
  { slug: "nad", size: "500mg" },
  { slug: "nad", size: "1000mg" },
  { slug: "5-amino-1mq", size: "50mg" },
  { slug: "wolverine-blend", size: "20mg" },
  { slug: "glow-blend", size: "70mg" },
  { slug: "klow-blend", size: "80mg" },
  { slug: "kpv", size: "10mg" },
  { slug: "cjc-ipa", size: "10mg" },
];

const eligible = new Set(
  KIT_VARIANTS.map((entry) => kitPriceKey(entry.slug, entry.size)),
);

export function isKitEligible(slug: string, size: string): boolean {
  return eligible.has(kitPriceKey(slug, size));
}
