import type { Product, ProductVariant } from "@/data/products";
import type { PurchasePack } from "@/lib/kits/public";

export type CartLine = {
  slug: string;
  size: string;
  qty: number;
  pack?: PurchasePack;
};

export type ResolvedCartLine = {
  line: CartLine;
  product: Product;
  variant: ProductVariant;
  lineTotal: number;
  unitPrice: number;
  pack: PurchasePack;
};
