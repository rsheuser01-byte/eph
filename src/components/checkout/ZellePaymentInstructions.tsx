"use client";

import { formatUSD } from "@/lib/checkout/pricing";
import {
  ZELLE_INSTRUCTIONS,
  ZELLE_PHONE,
  ZELLE_SHIP_NOTE,
  ZELLE_STEPS,
} from "@/lib/payments/zelleInstructions";
import { CopyToClipboardButton } from "@/components/CopyToClipboardButton";

type Props = {
  orderId?: string;
  amountDue?: number;
  variant?: "checkout" | "confirmation";
};

export function ZellePaymentInstructions({
  orderId,
  amountDue,
  variant = "checkout",
}: Props) {
  const isConfirmation = variant === "confirmation";

  return (
    <section className="min-w-0">
      {isConfirmation ? (
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          Pay by Zelle
        </h2>
      ) : (
        <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">
          Pay by Zelle
        </h2>
      )}

      {isConfirmation && orderId ? (
        <div className="mt-6 min-w-0 border border-line bg-bg-elevated p-4 sm:p-5">
          <p className="text-xs uppercase tracking-[0.14em] text-ink-soft">
            Order ID
          </p>
          <div className="mt-2 flex min-w-0 flex-col items-start gap-3">
            <p className="font-display w-full break-all text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {orderId}
            </p>
            <CopyToClipboardButton value={orderId} label="order ID" />
          </div>
        </div>
      ) : null}

      {typeof amountDue === "number" ? (
        <div className="mt-4 flex min-w-0 items-baseline justify-between gap-4 border border-line bg-bg-elevated px-4 py-3">
          <span className="text-sm text-ink-soft">Amount due</span>
          <span className="font-display text-xl font-semibold tabular-nums text-ink">
            {formatUSD(amountDue)}
          </span>
        </div>
      ) : null}

      <div className="mt-4 min-w-0 border border-accent/40 bg-accent/10 p-4 sm:p-5">
        <p className="text-xs uppercase tracking-[0.14em] text-ink-soft">
          Zelle number
        </p>
        <div className="mt-2 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-display break-all text-2xl font-semibold tabular-nums tracking-tight text-ink sm:text-3xl">
            {ZELLE_PHONE}
          </p>
          <CopyToClipboardButton value={ZELLE_PHONE} label="Zelle number" />
        </div>
      </div>

      <ol className="mt-6 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-ink">
        {ZELLE_STEPS.map((step) => (
          <li key={step} className="pl-1">
            {step}
          </li>
        ))}
      </ol>

      <p className="mt-5 text-sm leading-relaxed text-ink">{ZELLE_SHIP_NOTE}</p>

      <p className="mt-4 text-sm leading-relaxed text-ink-soft">
        {ZELLE_INSTRUCTIONS}
      </p>
    </section>
  );
}
