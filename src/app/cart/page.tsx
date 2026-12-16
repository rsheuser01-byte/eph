"use client";

import Link from "next/link";
import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { BogoFreeBadge } from "@/components/BogoFreeBadge";
import { CartLineQtyControls } from "@/components/CartLineQtyControls";
import { CartSuggest } from "@/components/CartSuggest";
import { productDisplayName } from "@/data/products";
import { cartLineKey } from "@/lib/cart/cart";
import { useCart } from "@/lib/cart/CartContext";
import { useCartAvailability } from "@/lib/cart/useCartAvailability";
import {
  KIT_NO_BOGO_COPY,
  KIT_PACK_LABEL,
  KIT_VIAL_COUNT,
  normalizePack,
} from "@/lib/kits/public";
import {
  FREE_SHIPPING_THRESHOLD,
  formatUSD,
  orderTotals,
} from "@/lib/checkout/pricing";

function CartRestoreNotice() {
  const searchParams = useSearchParams();
  const notice = searchParams.get("notice");
  if (notice === "unavailable") {
    return (
      <p className="mt-8 border border-line bg-panel px-4 py-3 text-sm text-ink">
        Some saved items are no longer available. We restored everything we
        could, with current catalog prices.
      </p>
    );
  }
  if (notice === "restored") {
    return (
      <p className="mt-8 border border-line bg-panel px-4 py-3 text-sm text-ink">
        Your saved cart has been restored. Prices reflect the current catalog.
      </p>
    );
  }
  return null;
}

export default function CartPage() {
  const {
    resolved,
    subtotal,
    setQty,
    remove,
    clampToAvailability,
    bogoEnabled,
  } = useCart();
  const availability = useCartAvailability(resolved);
  const { shipping, total } = orderTotals(subtotal);
  const remaining = FREE_SHIPPING_THRESHOLD - subtotal;

  useEffect(() => {
    if (availability) {
      clampToAvailability(availability);
    }
  }, [availability, clampToAvailability]);

  return (
    <div className="site-shell py-20">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="label">Cart</p>
          <h1 className="font-display mt-4 text-4xl font-semibold tracking-tight text-ink sm:text-6xl">
            Your cart
          </h1>
        </div>
        <Link
          href="/products"
          className="btn border-accent bg-accent/15 px-3 py-2 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-ink shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_55%,transparent)] transition hover:bg-accent hover:text-[#04070f] self-start sm:self-auto"
        >
          ← Keep shopping
        </Link>
      </div>

      <Suspense fallback={null}>
        <CartRestoreNotice />
      </Suspense>

      {resolved.length === 0 ? (
        <div className="mt-14 border-t border-line pt-14">
          <p className="text-sm text-ink-soft">Your cart is empty.</p>
          <Link
            href="/products"
            className="btn btn-primary btn-arrow mt-8"
          >
            Browse products
          </Link>
        </div>
      ) : (
        <div className="mt-14 grid gap-14 lg:grid-cols-[1.6fr_1fr]">
          <div className="border-t border-ink/20">
            {resolved.map(({ line, product, variant, lineTotal, unitPrice, pack }) => (
              <div
                key={cartLineKey(line)}
                className="grid grid-cols-[1fr_auto] gap-6 border-b border-line py-7"
              >
                <div>
                  <Link
                    href={`/products/${product.slug}`}
                    className="font-display text-xl font-semibold tracking-tight text-ink transition hover:text-accent"
                  >
                    {productDisplayName(product)}
                  </Link>
                  <p className="mt-1 text-xs uppercase tracking-[0.16em] text-ink-soft">
                    {pack === "kit"
                      ? `${variant.size} · ${KIT_PACK_LABEL} · ${formatUSD(unitPrice)} · SKU ${variant.sku}`
                      : `${variant.size} · ${formatUSD(unitPrice)} · SKU ${variant.sku}`}
                  </p>
                  {pack === "kit" ? (
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      {formatUSD(unitPrice / KIT_VIAL_COUNT)} per vial ·{" "}
                      {KIT_NO_BOGO_COPY}
                    </p>
                  ) : bogoEnabled ? (
                    <p className="mt-2 flex items-center gap-2 text-xs text-ink-soft">
                      <BogoFreeBadge paidQty={line.qty} />
                      <span>
                        Qty {line.qty} + {line.qty} free · ships {line.qty * 2}
                      </span>
                    </p>
                  ) : null}
                  <div className="mt-4 flex items-center gap-5">
                    <CartLineQtyControls
                      line={line}
                      sku={variant.sku}
                      availability={availability}
                      setQty={setQty}
                      bogoEnabled={bogoEnabled}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        remove(line.slug, line.size, normalizePack(line.pack))
                      }
                      className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-ink-soft transition hover:text-ink"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <span className="text-sm font-semibold tabular-nums text-ink">
                  {formatUSD(lineTotal)}
                </span>
              </div>
            ))}
            <CartSuggest resolved={resolved} />
          </div>

          <aside className="h-fit border border-line bg-bg-elevated p-8">
            <p className="label !text-ink">Summary</p>
            <div className="mt-6 flex items-center justify-between text-sm text-ink-soft">
              <span>Subtotal</span>
              <span className="tabular-nums text-ink">
                {formatUSD(subtotal)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm text-ink-soft">
              <span>Shipping</span>
              <span className="tabular-nums text-ink">
                {shipping === 0 ? "Free" : formatUSD(shipping)}
              </span>
            </div>
            {remaining > 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-ink-soft">
                Add {formatUSD(remaining)} more for free shipping.
              </p>
            ) : null}
            <div className="mt-6 flex items-center justify-between border-t border-line pt-5">
              <span className="font-display text-lg font-semibold text-ink">
                Total
              </span>
              <span className="font-display text-lg font-semibold tabular-nums text-ink">
                {formatUSD(total)}
              </span>
            </div>
            <Link href="/checkout" className="btn btn-primary btn-arrow mt-7 w-full">
              Proceed to checkout
            </Link>
            <p className="mt-3 text-center text-[0.7rem] leading-relaxed text-ink-soft/80">
              Secure checkout. We never store your card number.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
