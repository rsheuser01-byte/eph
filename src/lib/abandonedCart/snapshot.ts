import { getProductBySlug, getVariant, productDisplayName } from "@/data/products";
import { kitUnitPrice } from "@/lib/kits/pricing";
import { KIT_PACK_LABEL, normalizePack } from "@/lib/kits/public";
import { getSiteUrl } from "@/lib/seo/siteUrl";
import { SAVED_CART_CURRENCY } from "./constants";
import type { CartLineInput, SavedCartItem } from "./types";

function absoluteImageUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const base = getSiteUrl().replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function snapshotCartItems(
  lines: CartLineInput[],
  options: { kitMultiplier?: number } = {},
): {
  items: SavedCartItem[];
  subtotal: number;
  droppedCount: number;
} {
  const items: SavedCartItem[] = [];
  let droppedCount = 0;
  for (const line of lines) {
    const qty = Math.floor(line.qty);
    if (!Number.isFinite(qty) || qty < 1) {
      droppedCount += 1;
      continue;
    }
    const product = getProductBySlug(line.slug);
    const variant = product ? getVariant(product, line.size) : undefined;
    if (!product || !variant) {
      droppedCount += 1;
      continue;
    }
    const pack = normalizePack(line.pack);
    let unitPrice = variant.price;
    let name = productDisplayName(product);
    if (pack === "kit") {
      const kitPrice = kitUnitPrice(
        product.slug,
        variant.size,
        options.kitMultiplier,
      );
      if (kitPrice === null) {
        droppedCount += 1;
        continue;
      }
      unitPrice = kitPrice;
      name = `${productDisplayName(product)} · ${KIT_PACK_LABEL}`;
    }
    items.push({
      slug: product.slug,
      size: variant.size,
      sku: variant.sku,
      name,
      quantity: qty,
      unitPrice,
      imageUrl: absoluteImageUrl(variant.image),
      ...(pack === "kit" ? { pack } : {}),
    });
  }
  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );
  return { items, subtotal, droppedCount };
}

export function cartCurrency(): string {
  return SAVED_CART_CURRENCY;
}
