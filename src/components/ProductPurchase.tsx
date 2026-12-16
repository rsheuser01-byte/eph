"use client";

import Image from "next/image";
import { useState } from "react";
import { productDisplayName, type Product } from "@/data/products";
import { ProductAssaySignals } from "@/components/ProductAssaySignals";
import { ProductResearchUseNotice } from "@/components/ProductResearchUseNotice";
import { RestockNotifyForm } from "@/components/RestockNotifyForm";
import { useCart } from "@/lib/cart/CartContext";
import {
  BOGO_LABEL,
  BOGO_PRODUCT_LINE,
  paidQtyCapacity,
} from "@/lib/checkout/bogo";
import { formatUSD } from "@/lib/checkout/pricing";
import {
  KIT_NO_BOGO_COPY,
  KIT_PACK_LABEL,
  KIT_PRICE_COPY,
  KIT_VIAL_COUNT,
  type PurchasePack,
} from "@/lib/kits/public";
import { defaultInStockSize } from "@/lib/products/defaultInStockSize";

type ProductPurchaseProps = {
  product: Product;
  disclaimer: string;
  /** sku -> qty on hand. null means inventory not configured (treat as available). */
  availability?: Record<string, number | null>;
  /** Computed kit prices for this product (no cost / multiplier). */
  kitOffers?: Array<{ size: string; kitPrice: number }>;
};

export function ProductPurchase({
  product,
  disclaimer,
  availability = {},
  kitOffers = [],
}: ProductPurchaseProps) {
  const { add, bogoEnabled } = useCart();
  const [size, setSize] = useState(() =>
    defaultInStockSize(product.variants, availability),
  );
  const [qty, setQty] = useState(1);
  const [pack, setPack] = useState<PurchasePack>("single");

  const variant = product.variants.find((item) => item.size === size);
  const hasVariants = product.variants.length > 0;
  const kitOffer = kitOffers.find((offer) => offer.size === size);
  const kitAvailable = Boolean(kitOffer);
  const activePack: PurchasePack =
    pack === "kit" && kitAvailable ? "kit" : "single";
  const stock =
    variant && Object.prototype.hasOwnProperty.call(availability, variant.sku)
      ? availability[variant.sku]
      : null;
  const singleCapacity = paidQtyCapacity(stock, bogoEnabled);
  const kitCapacity =
    stock === null || stock === undefined
      ? 99
      : Math.max(0, Math.floor(stock / KIT_VIAL_COUNT));
  const paidCapacity = activePack === "kit" ? kitCapacity : singleCapacity;
  const inStock =
    paidCapacity === null || paidCapacity === undefined || paidCapacity > 0;
  const maxQty =
    paidCapacity === null || paidCapacity === undefined
      ? 99
      : Math.max(0, paidCapacity);
  const showNotify =
    Boolean(variant) &&
    activePack === "single" &&
    (!inStock || maxQty < 1);
  const bogoBlockedByStock =
    bogoEnabled &&
    showNotify &&
    stock !== null &&
    stock !== undefined &&
    stock > 0;
  const showAssay = product.category !== "Supply";
  const displayPrice =
    activePack === "kit" && kitOffer
      ? kitOffer.kitPrice
      : variant?.price;
  const perVial =
    activePack === "kit" && kitOffer
      ? kitOffer.kitPrice / KIT_VIAL_COUNT
      : null;
  const kitOut =
    activePack === "kit" && kitAvailable && (kitCapacity === 0 || !inStock);

  function handleAdd() {
    if (!variant || !inStock) {
      return;
    }
    add(
      product.slug,
      variant.size,
      Math.min(qty, maxQty || 1),
      maxQty,
      activePack,
      activePack === "kit" ? kitOffer?.kitPrice : undefined,
    );
  }

  function selectSize(nextSize: string) {
    setSize(nextSize);
    const stillKit = kitOffers.some((offer) => offer.size === nextSize);
    if (pack === "kit" && !stillKit) {
      setPack("single");
    }
  }

  return (
    <div className="mt-14">
      <p className="label">{product.category}</p>
      <h1 className="font-display mt-4 text-5xl font-semibold tracking-tight text-ink sm:text-7xl">
        {productDisplayName(product)}
      </h1>
      <ProductResearchUseNotice className="mt-6 max-w-xl" />
      <p className="mt-5 text-xs uppercase tracking-[0.18em] text-ink-soft">
        SKU {product.sku}
      </p>
      <p className="mt-8 max-w-2xl text-base leading-relaxed text-ink-soft">
        {product.shortDescription}
      </p>

      {showAssay ? (
        <ProductAssaySignals productSlug={product.slug} variant="detail" />
      ) : null}

      <div className="mt-10 grid gap-10 border-t border-line pt-10 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] sm:items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="min-w-0 max-w-md">
          {product.variants.length > 0 ? (
            <div>
              <p className="label mb-3 !text-ink-soft">Vial size</p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((item) => {
                  const active = item.size === size;
                  const itemStock = Object.prototype.hasOwnProperty.call(
                    availability,
                    item.sku,
                  )
                    ? availability[item.sku]
                    : null;
                  const itemCapacity = paidQtyCapacity(itemStock, bogoEnabled);
                  const itemInStock =
                    itemCapacity === null ||
                    itemCapacity === undefined ||
                    itemCapacity > 0;
                  return (
                    <button
                      key={item.sku}
                      type="button"
                      onClick={() => selectSize(item.size)}
                      data-active={active}
                      className={`border px-4 py-2.5 text-sm font-semibold tabular-nums transition ${
                        active
                          ? "border-accent bg-accent/10 text-ink"
                          : "border-line text-ink-soft hover:border-ink/40 hover:text-ink"
                      } ${itemInStock ? "" : "opacity-50"}`}
                    >
                      {item.size}
                      <span className="ml-2 text-ink-soft">
                        {formatUSD(item.price)}
                      </span>
                      {!itemInStock ? (
                        <span className="ml-2 text-[0.65rem] uppercase tracking-[0.12em]">
                          Out
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {kitAvailable ? (
            <div className={product.variants.length > 0 ? "mt-8" : ""}>
              <p className="label mb-3 !text-ink-soft">Pack</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPack("single")}
                  data-active={activePack === "single"}
                  className={`min-h-12 border px-3 py-3 text-left text-sm font-semibold transition ${
                    activePack === "single"
                      ? "border-accent bg-accent/10 text-ink"
                      : "border-line text-ink-soft hover:border-ink/40 hover:text-ink"
                  }`}
                >
                  Single
                  {variant ? (
                    <span className="mt-1 block text-xs font-normal tabular-nums text-ink-soft">
                      {formatUSD(variant.price)} / vial
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={() => setPack("kit")}
                  data-active={activePack === "kit"}
                  className={`min-h-12 border px-3 py-3 text-left text-sm font-semibold transition ${
                    activePack === "kit"
                      ? "border-accent bg-accent/10 text-ink"
                      : "border-line text-ink-soft hover:border-ink/40 hover:text-ink"
                  }`}
                >
                  {KIT_PACK_LABEL}
                  {kitOffer ? (
                    <span className="mt-1 block text-xs font-normal tabular-nums text-ink-soft">
                      {formatUSD(kitOffer.kitPrice)}
                    </span>
                  ) : null}
                </button>
              </div>
            </div>
          ) : null}

          {typeof displayPrice === "number" ? (
            <p
              className={`font-display text-3xl font-semibold tracking-tight text-ink ${
                product.variants.length > 0 || kitAvailable ? "mt-8" : ""
              }`}
            >
              {formatUSD(displayPrice)}
            </p>
          ) : null}

          {perVial !== null ? (
            <p className="mt-2 text-sm tabular-nums text-ink-soft">
              {formatUSD(perVial)} per vial · {KIT_PRICE_COPY}
            </p>
          ) : null}

          {activePack === "kit" ? (
            <p className="mt-2 text-xs uppercase tracking-[0.16em] text-ink-soft">
              {KIT_NO_BOGO_COPY}
            </p>
          ) : bogoEnabled ? (
            <p className="mt-2 text-xs uppercase tracking-[0.16em] text-accent">
              {BOGO_PRODUCT_LINE}
            </p>
          ) : null}

          {kitOut ? (
            <p className="mt-6 text-sm text-ink-soft">
              Kits need {KIT_VIAL_COUNT} vials in stock
              {stock !== null && stock !== undefined
                ? ` (only ${stock} left)`
                : ""}
              . Choose Single, or we can email you when more arrives.
            </p>
          ) : null}

          {showNotify && variant ? (
            <div className={variant && product.variants.length > 0 ? "mt-8" : "mt-6"}>
              {bogoBlockedByStock ? (
                <p className="mb-4 text-sm text-ink-soft">
                  {BOGO_LABEL} needs 2 units in stock for this size. Only {stock}{" "}
                  left — we can email you when more arrives.
                </p>
              ) : null}
              <RestockNotifyForm
                key={variant.sku}
                productSlug={product.slug}
                productName={productDisplayName(product)}
                sku={variant.sku}
                size={variant.size}
              />
            </div>
          ) : (
            <div
              className={`flex flex-col gap-3 sm:flex-row sm:items-stretch ${
                variant ? "mt-6" : ""
              }`}
            >
              <div className="flex items-center border border-line">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((value) => Math.max(1, value - 1))}
                  className="px-4 py-3 text-lg text-ink-soft transition hover:text-ink"
                >
                  −
                </button>
                <span className="min-w-10 text-center text-sm font-semibold tabular-nums text-ink">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setQty((value) => Math.min(Math.max(maxQty, 1), value + 1))
                  }
                  className="px-4 py-3 text-lg text-ink-soft transition hover:text-ink"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                disabled={
                  !hasVariants ||
                  !variant ||
                  !inStock ||
                  maxQty < 1 ||
                  kitOut
                }
                className="btn btn-primary btn-arrow flex-1 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add to cart
              </button>
            </div>
          )}

          {stock !== null && stock !== undefined && stock > 0 ? (
            <p className="mt-3 text-xs text-ink-soft">{stock} in stock</p>
          ) : null}

          <p className="mt-12 text-[0.7rem] leading-relaxed text-ink-soft/80">
            {disclaimer}
          </p>
        </div>

        {product.variants.some((item) => item.image) ? (
          <div className="relative mx-auto aspect-square w-full max-w-[18rem] overflow-hidden border border-line bg-white sm:mx-0 sm:justify-self-end">
            {product.variants.map((item) =>
              item.image ? (
                <Image
                  key={item.sku}
                  src={`${item.image}?v=8`}
                  alt={`${productDisplayName(product)} ${item.size} research vial`}
                  fill
                  sizes="288px"
                  unoptimized
                  priority={item.size === size}
                  className={`object-contain object-center p-3 transition-opacity duration-200 ${
                    item.size === size
                      ? "opacity-100"
                      : "pointer-events-none opacity-0"
                  }`}
                />
              ) : null,
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
