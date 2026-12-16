"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatUSD } from "@/lib/checkout/pricing";
import type { AdminKitRow } from "@/lib/kits/types";

type Props = {
  multiplier: number;
  kits: AdminKitRow[];
};

export function AdminKitSettings({ multiplier, kits }: Props) {
  const router = useRouter();
  const [value, setValue] = useState(String(multiplier));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kitMultiplier: Number(value) }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save kit multiplier.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-16 border-t border-line pt-14">
      <h2 className="font-display text-2xl font-semibold text-ink">
        Kit pricing
      </h2>
      <p className="mt-3 max-w-2xl text-sm text-ink-soft">
        A kit is 10 vials of one size. Kit price is multiplier × the current
        single-vial list price, rounded to two decimals. Supplier cost is
        admin-only reference and is not used in the kit price. Changes apply
        to new carts and checkouts immediately (prices are always recomputed
        on the server). Kits never receive Buy One Get One Free.
      </p>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <label className="text-sm text-ink-soft">
          Kit multiplier
          <input
            type="number"
            min={1}
            max={10}
            step={0.01}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="mt-2 block w-28 border border-line bg-panel px-3 py-2 text-sm tabular-nums text-ink"
          />
        </label>
        <button
          type="button"
          disabled={pending}
          onClick={() => void save()}
          className="btn btn-primary px-4 py-2 text-sm disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save multiplier"}
        </button>
        {error ? <span className="text-sm text-red-700">{error}</span> : null}
      </div>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-ink/20 text-[0.68rem] uppercase tracking-[0.14em] text-ink-soft">
              <th className="py-3 pr-4 font-semibold">Product</th>
              <th className="py-3 pr-4 font-semibold">Variant</th>
              <th className="py-3 pr-4 font-semibold">Single</th>
              <th className="py-3 pr-4 font-semibold">Kit price</th>
              <th className="py-3 pr-4 font-semibold">Per vial</th>
              <th className="py-3 pr-4 font-semibold">Supplier cost</th>
            </tr>
          </thead>
          <tbody>
            {kits.map((row) => (
              <tr key={`${row.slug}::${row.size}`} className="border-b border-line">
                <td className="py-3 pr-4 text-ink">{row.name}</td>
                <td className="py-3 pr-4 text-ink-soft">{row.size}</td>
                <td className="py-3 pr-4 tabular-nums text-ink">
                  {formatUSD(row.singlePrice)}
                </td>
                <td className="py-3 pr-4 tabular-nums text-ink">
                  {formatUSD(row.kitPrice)}
                </td>
                <td className="py-3 pr-4 tabular-nums text-ink-soft">
                  {formatUSD(row.perVial)}
                </td>
                <td className="py-3 pr-4 tabular-nums text-ink-soft">
                  {formatUSD(row.cost)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
