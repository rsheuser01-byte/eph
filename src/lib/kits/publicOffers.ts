import { getProductBySlug, productDisplayName } from "@/data/products";
import { kitCostEntries } from "./costs";
import {
  computeKitPerVialPrice,
  computeKitPrice,
} from "./pricing";
import { getKitMultiplier } from "./settings";
import type { AdminKitRow, PublicKitOffer } from "./types";

export type { AdminKitRow, PublicKitOffer };

export async function listPublicKitOffers(
  multiplier?: number,
): Promise<PublicKitOffer[]> {
  const factor = multiplier ?? (await getKitMultiplier());
  return kitCostEntries().map((entry) => ({
    slug: entry.slug,
    size: entry.size,
    kitPrice: computeKitPrice(entry.cost, factor),
  }));
}

export async function listPublicKitOffersForProduct(
  slug: string,
  multiplier?: number,
): Promise<Array<{ size: string; kitPrice: number }>> {
  const offers = await listPublicKitOffers(multiplier);
  return offers
    .filter((offer) => offer.slug === slug)
    .map((offer) => ({ size: offer.size, kitPrice: offer.kitPrice }));
}

export async function listAdminKitRows(
  multiplier?: number,
): Promise<AdminKitRow[]> {
  const factor = multiplier ?? (await getKitMultiplier());
  const rows: AdminKitRow[] = [];
  for (const entry of kitCostEntries()) {
    const product = getProductBySlug(entry.slug);
    const variant = product?.variants.find((item) => item.size === entry.size);
    if (!product || !variant) {
      continue;
    }
    const kitPrice = computeKitPrice(entry.cost, factor);
    rows.push({
      slug: entry.slug,
      name: productDisplayName(product),
      size: entry.size,
      sku: variant.sku,
      cost: entry.cost,
      kitPrice,
      perVial: computeKitPerVialPrice(kitPrice),
      singlePrice: variant.price,
    });
  }
  return rows;
}
