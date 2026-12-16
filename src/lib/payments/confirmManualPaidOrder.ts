import { stockItemsFromOrder } from "@/lib/inventory";
import {
  commitReservations,
  createReservations,
  reservationExpiresAt,
} from "@/lib/inventory/reservations";
import type { OrderRecord, OrderStore } from "@/lib/orders/types";

export type ConfirmManualPaidOrderDeps = {
  orderStore: OrderStore;
  enqueuePaid: (orderId: string) => Promise<void>;
  createStock?: (
    order: OrderRecord,
    expiresAt: Date,
  ) => Promise<void>;
  commitStock?: (orderId: string) => Promise<void>;
  logSecurityEvent?: (event: string, detail: Record<string, unknown>) => void;
};

export type ConfirmManualPaidOrderResult =
  | { outcome: "approved" }
  | { outcome: "already" }
  | { outcome: "inventory" }
  | { outcome: "invalid_status"; paymentStatus: string };

/**
 * Mark a pending manual (Zelle) order paid: decrement inventory, set approved,
 * enqueue paid side effects. Idempotent if already approved.
 * Mirrors Stripe webhook success without amount verification — admin confirmed funds.
 */
export async function confirmManualPaidOrder(
  order: OrderRecord,
  deps: ConfirmManualPaidOrderDeps,
): Promise<ConfirmManualPaidOrderResult> {
  const orderId = order.orderId;
  const log =
    deps.logSecurityEvent ??
    ((event, detail) => {
      console.error(`[security] ${event}`, detail);
    });

  if (order.paymentStatus === "approved") {
    return { outcome: "already" };
  }

  if (
    order.paymentStatus !== "pending" &&
    order.paymentStatus !== "review_required"
  ) {
    return {
      outcome: "invalid_status",
      paymentStatus: order.paymentStatus,
    };
  }

  const commitStock = deps.commitStock ?? commitReservations;
  const createStock =
    deps.createStock ??
    (async (record: OrderRecord, expiresAt: Date) => {
      await createReservations(
        stockItemsFromOrder(record.items),
        record.orderId,
        expiresAt,
        "admin",
      );
    });

  try {
    await createStock(order, reservationExpiresAt());
    await commitStock(orderId);
  } catch (error) {
    log("manual_paid_commit_stock_failed", {
      orderId,
      message: error instanceof Error ? error.message : "unknown",
    });
    if (deps.orderStore.updateStatus) {
      await deps.orderStore.updateStatus(orderId, {
        paymentStatus: "review_required",
      });
    }
    return { outcome: "inventory" };
  }

  if (deps.orderStore.updateStatus) {
    await deps.orderStore.updateStatus(orderId, {
      paymentStatus: "approved",
    });
  }

  try {
    await deps.enqueuePaid(orderId);
  } catch (error) {
    log("manual_paid_outbox_enqueue_failed", {
      orderId,
      message: error instanceof Error ? error.message : "unknown",
    });
  }

  return { outcome: "approved" };
}
