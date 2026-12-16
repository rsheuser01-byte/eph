import { roundMoney } from "@/lib/checkout/pricing";
import { supplierKitCost } from "./costs";
import { KIT_VIAL_COUNT } from "./public";

export const DEFAULT_KIT_MULTIPLIER = 4.25;
export const MIN_KIT_MULTIPLIER = 1;
export const MAX_KIT_MULTIPLIER = 10;
export const KIT_MULTIPLIER_SETTING_KEY = "kit_multiplier";

export type ParseKitMultiplierResult =
  | { ok: true; value: number }
  | { ok: false; error: string };

export function parseKitMultiplier(raw: unknown): ParseKitMultiplierResult {
  const value = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(value)) {
    return { ok: false, error: "Kit multiplier must be a number." };
  }
  if (value < MIN_KIT_MULTIPLIER || value > MAX_KIT_MULTIPLIER) {
    return {
      ok: false,
      error: `Kit multiplier must be between ${MIN_KIT_MULTIPLIER.toFixed(1)} and ${MAX_KIT_MULTIPLIER.toFixed(1)}.`,
    };
  }
  return { ok: true, value: roundMoney(value) };
}

export function computeKitPrice(
  cost: number,
  multiplier?: number,
): number {
  return roundMoney((multiplier ?? DEFAULT_KIT_MULTIPLIER) * cost);
}

export function computeKitPerVialPrice(kitPrice: number): number {
  return roundMoney(kitPrice / KIT_VIAL_COUNT);
}

export function kitUnitPrice(
  slug: string,
  size: string,
  multiplier?: number,
): number | null {
  const cost = supplierKitCost(slug, size);
  if (cost === undefined) {
    return null;
  }
  return computeKitPrice(cost, multiplier ?? DEFAULT_KIT_MULTIPLIER);
}
