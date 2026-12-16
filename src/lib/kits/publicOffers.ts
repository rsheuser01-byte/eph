import { getProductBySlug, getVariant, productDisplayName } from "@/data/products";
import { supplierKitCost } from "./costs";
import {
  computeKitPerVialPrice,
  computeKitPrice,
} from "./pricing";
import { getKitMultiplier } from "./settings";
import type { AdminKitRow, PublicKitOffer } from "./types";
import { KIT_VARIANTS } from "./variants";

export type { AdminKitRow, PublicKitOffer };

export async function listPublicKitOffers(
  multiplier?: number,
): Promise<PublicKitOffer[]> {
  const factor = multiplier ?? (await getKitMultiplier());
  const offers: PublicKitOffer[] = [];
  for (const entry of KIT_VARIANTS) {
    const product = getProductBySlug(entry.slug);
    const variant = product ? getVariant(product, entry.size) : undefined;
    if (!product || !variant) {
      continue;
    }
    offers.push({
      slug: entry.slug,
      size: entry.size,
      kitPrice: computeKitPrice(variant.price, factor),
    });
  }
  return offers;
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
  for (const entry of KIT_VARIANTS) {
    const product = getProductBySlug(entry.slug);
    const variant = product ? getVariant(product, entry.size) : undefined;
    const cost = supplierKitCost(entry.slug, entry.size);
    if (!product || !variant || cost === undefined) {
      continue;
    }
    const kitPrice = computeKitPrice(variant.price, factor);
    rows.push({
      slug: entry.slug,
      name: productDisplayName(product),
      size: entry.size,
      sku: variant.sku,
      cost,
      kitPrice,
      perVial: computeKitPerVialPrice(kitPrice),
      singlePrice: variant.price,
    });
  }
  return rows;
}
