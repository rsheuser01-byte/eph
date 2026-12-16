"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  addLine,
  cartCount,
  cartSubtotal,
  clampResolvedLinesToStock,
  removeLine,
  resolveLines,
  sanitizeLines,
  updateQty,
  type KitPriceMap,
} from "./cart";
import type { CartLine, ResolvedCartLine } from "./types";
import { scheduleAbandonedCartSync } from "@/lib/abandonedCart/clientSync";
import { normalizePack, type PurchasePack } from "@/lib/kits/public";

const STORAGE_KEY = "eph-cart";

type CartContextValue = {
  lines: CartLine[];
  resolved: ResolvedCartLine[];
  count: number;
  subtotal: number;
  isOpen: boolean;
  bogoEnabled: boolean;
  kitPrices: KitPriceMap;
  add: (
    slug: string,
    size: string,
    qty?: number,
    maxQty?: number,
    pack?: PurchasePack,
    displayKitPrice?: number,
  ) => void;
  setQty: (
    slug: string,
    size: string,
    qty: number,
    maxQty?: number,
    pack?: PurchasePack,
  ) => void;
  remove: (slug: string, size: string, pack?: PurchasePack) => void;
  replace: (next: CartLine[]) => void;
  clear: () => void;
  clampToAvailability: (
    availability: Record<string, number | null>,
  ) => void;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function readStored(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return sanitizeLines(
      parsed.filter((item): item is CartLine => {
        if (
          typeof item?.slug !== "string" ||
          typeof item?.size !== "string" ||
          typeof item?.qty !== "number"
        ) {
          return false;
        }
        return true;
      }).map((item) => ({
        slug: item.slug,
        size: item.size,
        qty: item.qty,
        pack: normalizePack(item.pack),
      })),
    );
  } catch {
    return [];
  }
}

export function CartProvider({
  children,
  bogoEnabled = true,
}: {
  children: React.ReactNode;
  bogoEnabled?: boolean;
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [kitPrices, setKitPrices] = useState<KitPriceMap>({});
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const hasSyncedRef = useRef(false);

  useEffect(() => {
    setLines(readStored());
    setHydrated(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadKitPrices() {
      try {
        const response = await fetch("/api/kit-prices", { cache: "no-store" });
        if (!response.ok) {
          return;
        }
        const json = (await response.json()) as {
          prices?: Array<{ slug: string; size: string; kitPrice: number }>;
        };
        if (cancelled || !Array.isArray(json.prices)) {
          return;
        }
        const next: KitPriceMap = {};
        for (const row of json.prices) {
          if (
            typeof row?.slug === "string" &&
            typeof row?.size === "string" &&
            typeof row?.kitPrice === "number"
          ) {
            next[`${row.slug}::${row.size}`] = row.kitPrice;
          }
        }
        if (!cancelled) {
          setKitPrices(next);
        }
      } catch {
        // Display falls back until checkout recomputes server-side.
      }
    }
    void loadKitPrices();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Ignore storage failures (private mode, quota, etc.).
    }
    if (lines.length > 0) {
      hasSyncedRef.current = true;
      scheduleAbandonedCartSync(lines);
      return;
    }
    if (hasSyncedRef.current) {
      scheduleAbandonedCartSync(lines);
    }
  }, [lines, hydrated]);

  const add = useCallback(
    (
      slug: string,
      size: string,
      qty = 1,
      maxQty?: number,
      pack: PurchasePack = "single",
      displayKitPrice?: number,
    ) => {
      if (
        pack === "kit" &&
        typeof displayKitPrice === "number" &&
        Number.isFinite(displayKitPrice)
      ) {
        setKitPrices((current) => ({
          ...current,
          [`${slug}::${size}`]: displayKitPrice,
        }));
      }
      setLines((current) => addLine(current, slug, size, qty, maxQty, pack));
      setIsOpen(true);
    },
    [],
  );

  const setQty = useCallback(
    (
      slug: string,
      size: string,
      qty: number,
      maxQty?: number,
      pack: PurchasePack = "single",
    ) => {
      setLines((current) =>
        updateQty(current, slug, size, qty, maxQty, pack),
      );
    },
    [],
  );

  const remove = useCallback(
    (slug: string, size: string, pack: PurchasePack = "single") => {
      setLines((current) => removeLine(current, slug, size, pack));
    },
    [],
  );

  const replace = useCallback((next: CartLine[]) => {
    setLines(sanitizeLines(next));
  }, []);

  const clampToAvailability = useCallback(
    (availability: Record<string, number | null>) => {
      setLines((current) => {
        const resolved = resolveLines(current, kitPrices);
        return clampResolvedLinesToStock(
          current,
          resolved,
          availability,
          bogoEnabled,
        );
      });
    },
    [bogoEnabled, kitPrices],
  );

  const clear = useCallback(() => {
    setLines([]);
    try {
      // Write immediately so a full-page return from Stripe/mock HPP cannot
      // rehydrate the old cart from localStorage after clear() in the same tick.
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures (private mode, quota, etc.).
    }
  }, []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const resolved = useMemo(
    () => resolveLines(lines, kitPrices),
    [lines, kitPrices],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      resolved,
      count: cartCount(lines, kitPrices),
      subtotal: cartSubtotal(lines, kitPrices),
      isOpen,
      bogoEnabled,
      kitPrices,
      add,
      setQty,
      remove,
      replace,
      clear,
      clampToAvailability,
      openCart,
      closeCart,
    }),
    [
      lines,
      resolved,
      kitPrices,
      isOpen,
      bogoEnabled,
      add,
      setQty,
      remove,
      replace,
      clear,
      clampToAvailability,
      openCart,
      closeCart,
    ],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
