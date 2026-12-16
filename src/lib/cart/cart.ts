import {
  getProductBySlug,
  getVariant,
  type Product,
} from "@/data/products";
import { paidQtyCapacity } from "@/lib/checkout/bogo";
import { KIT_VIAL_COUNT, normalizePack, type PurchasePack } from "@/lib/kits/public";
import { isKitEligible } from "@/lib/kits/variants";
import type { CartLine, ResolvedCartLine } from "./types";

export const MAX_QTY_PER_LINE = 99;

export type KitPriceMap = Record<string, number>;

function linePack(line: Pick<CartLine, "pack">): PurchasePack {
  return normalizePack(line.pack);
}

function sameLine(
  line: CartLine,
  slug: string,
  size: string,
  pack: PurchasePack = "single",
): boolean {
  return line.slug === slug && line.size === size && linePack(line) === pack;
}

function clampQty(qty: number, maxQty = MAX_QTY_PER_LINE): number {
  const ceiling = Math.max(0, Math.min(MAX_QTY_PER_LINE, Math.floor(maxQty)));
  if (ceiling < 1) {
    return 0;
  }
  if (!Number.isFinite(qty)) {
    return 1;
  }
  const rounded = Math.floor(qty);
  if (rounded < 1) {
    return 1;
  }
  return Math.min(rounded, ceiling);
}

export function cartLineKey(line: Pick<CartLine, "slug" | "size" | "pack">): string {
  return `${line.slug}::${line.size}::${linePack(line)}`;
}

/**
 * Max paid units a shopper may hold for a SKU given live availability.
 * Missing key / null qty → inventory not configured → allow global max.
 * When BOGO is on, single-vial capacity is floor(stock / 2) so the free unit
 * is in stock. Kits never get BOGO: capacity is floor(stock / 10).
 */
export function purchasableMaxQty(
  sku: string,
  availability: Record<string, number | null> | null | undefined,
  bogoEnabled = false,
  pack: PurchasePack = "single",
): number {
  if (!availability || !Object.prototype.hasOwnProperty.call(availability, sku)) {
    return MAX_QTY_PER_LINE;
  }
  const stock = availability[sku];
  if (stock === null || stock === undefined) {
    return MAX_QTY_PER_LINE;
  }
  if (pack === "kit") {
    return Math.max(
      0,
      Math.min(MAX_QTY_PER_LINE, Math.floor(Math.max(0, stock) / KIT_VIAL_COUNT)),
    );
  }
  const capacity = paidQtyCapacity(stock, bogoEnabled);
  if (capacity === null) {
    return MAX_QTY_PER_LINE;
  }
  return Math.max(0, Math.min(MAX_QTY_PER_LINE, capacity));
}

// All helpers return new arrays; the input is never mutated.
export function addLine(
  lines: CartLine[],
  slug: string,
  size: string,
  qty: number,
  maxQty = MAX_QTY_PER_LINE,
  pack: PurchasePack = "single",
): CartLine[] {
  const safePack = normalizePack(pack);
  const safeQty = clampQty(qty, maxQty);
  if (safeQty < 1) {
    return lines;
  }
  const existing = lines.find((line) => sameLine(line, slug, size, safePack));
  const nextLine: CartLine =
    safePack === "kit"
      ? { slug, size, qty: safeQty, pack: "kit" }
      : { slug, size, qty: safeQty };
  if (!existing) {
    return [...lines, nextLine];
  }
  return lines.map((line) => {
    if (!sameLine(line, slug, size, safePack)) {
      return line;
    }
    const qty = clampQty(line.qty + safeQty, maxQty);
    return safePack === "kit"
      ? { slug, size, qty, pack: "kit" as const }
      : { slug, size, qty };
  });
}

export function updateQty(
  lines: CartLine[],
  slug: string,
  size: string,
  qty: number,
  maxQty = MAX_QTY_PER_LINE,
  pack: PurchasePack = "single",
): CartLine[] {
  const safePack = normalizePack(pack);
  if (qty < 1) {
    return removeLine(lines, slug, size, safePack);
  }
  const safeQty = clampQty(qty, maxQty);
  if (safeQty < 1) {
    return removeLine(lines, slug, size, safePack);
  }
  return lines.map((line) => {
    if (!sameLine(line, slug, size, safePack)) {
      return line;
    }
    return safePack === "kit"
      ? { slug, size, qty: safeQty, pack: "kit" as const }
      : { slug, size, qty: safeQty };
  });
}

export function removeLine(
  lines: CartLine[],
  slug: string,
  size: string,
  pack: PurchasePack = "single",
): CartLine[] {
  const safePack = normalizePack(pack);
  return lines.filter((line) => !sameLine(line, slug, size, safePack));
}

/** Cap each resolved line to live stock (removes lines when stock is 0). */
export function clampResolvedLinesToStock(
  lines: CartLine[],
  resolved: ResolvedCartLine[],
  availability: Record<string, number | null>,
  bogoEnabled = false,
): CartLine[] {
  let next = lines;
  for (const item of resolved) {
    const pack = item.pack;
    const max = purchasableMaxQty(
      item.variant.sku,
      availability,
      pack === "kit" ? false : bogoEnabled,
      pack,
    );
    if (item.line.qty > max) {
      next = updateQty(next, item.line.slug, item.line.size, max, max, pack);
    }
  }
  return next;
}

export function resolveLines(
  lines: CartLine[],
  kitPrices: KitPriceMap = {},
): ResolvedCartLine[] {
  const resolved: ResolvedCartLine[] = [];
  for (const line of lines) {
    const product: Product | undefined = getProductBySlug(line.slug);
    if (!product) {
      continue;
    }
    const variant = getVariant(product, line.size);
    if (!variant) {
      continue;
    }
    const pack = linePack(line);
    if (pack === "kit") {
      if (!isKitEligible(product.slug, variant.size)) {
        continue;
      }
      const kitPrice = kitPrices[`${product.slug}::${variant.size}`];
      if (typeof kitPrice !== "number") {
        continue;
      }
      resolved.push({
        line: { ...line, pack },
        product,
        variant,
        unitPrice: kitPrice,
        lineTotal: kitPrice * line.qty,
        pack,
      });
      continue;
    }
    resolved.push({
      line: { ...line, pack: "single" },
      product,
      variant,
      unitPrice: variant.price,
      lineTotal: variant.price * line.qty,
      pack: "single",
    });
  }
  return resolved;
}

/**
 * Drop lines that no longer match the catalog (removed products / sizes).
 * Keeps persisted carts from breaking checkout after catalog changes.
 * Kit lines without a live price are kept until prices load so refresh
 * does not wipe the cart; ineligible kit SKUs are dropped.
 */
export function sanitizeLines(
  lines: CartLine[],
  kitPrices?: KitPriceMap,
): CartLine[] {
  const kept: CartLine[] = [];
  for (const line of lines) {
    const product = getProductBySlug(line.slug);
    const variant = product ? getVariant(product, line.size) : undefined;
    if (!product || !variant) {
      continue;
    }
    const pack = linePack(line);
    if (pack === "kit" && !isKitEligible(product.slug, variant.size)) {
      continue;
    }
    if (pack === "kit" && kitPrices && typeof kitPrices[`${product.slug}::${variant.size}`] !== "number") {
      continue;
    }
    kept.push(
      pack === "kit"
        ? { slug: product.slug, size: variant.size, qty: line.qty, pack: "kit" }
        : { slug: product.slug, size: variant.size, qty: line.qty },
    );
  }
  return kept;
}

export function cartSubtotal(
  lines: CartLine[],
  kitPrices: KitPriceMap = {},
): number {
  return resolveLines(lines, kitPrices).reduce(
    (sum, item) => sum + item.lineTotal,
    0,
  );
}

export function cartCount(
  lines: CartLine[],
  kitPrices: KitPriceMap = {},
): number {
  return resolveLines(lines, kitPrices).reduce(
    (sum, item) => sum + item.line.qty,
    0,
  );
}
