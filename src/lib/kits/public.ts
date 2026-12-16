export type PurchasePack = "single" | "kit";

/** Physical vials shipped (and deducted from inventory) per paid kit line. */
export const KIT_VIAL_COUNT = 10;

export const KIT_PACK_LABEL = "Kit (10 vials)";

export const KIT_NO_BOGO_COPY =
  "Buy One Get One Free does not apply to kits.";

/** Shown under the kit pack price on product and cart surfaces. */
export const KIT_PRICE_COPY = "10 vials at the kit pack price";

export function normalizePack(value: unknown): PurchasePack {
  return value === "kit" ? "kit" : "single";
}

export function isKitPack(value: unknown): boolean {
  return normalizePack(value) === "kit";
}

export function kitPriceKey(slug: string, size: string): string {
  return `${slug}::${size}`;
}

export function formatPackOption(
  size: string,
  pack: PurchasePack | undefined,
): string {
  if (normalizePack(pack) === "kit") {
    return `${size} · ${KIT_PACK_LABEL}`;
  }
  return size;
}
