import { NextResponse } from "next/server";
import { assertAdminApiSession } from "@/lib/admin/auth";
import { adjustStock, stockItemsFromOrder } from "@/lib/inventory";
import { enqueueOrderRefunded } from "@/lib/outbox/enqueue";
import { getOrderStore } from "@/lib/orders";
import { getPaymentProviderByName } from "@/lib/payments";
import { writeAuditLog } from "@/lib/security/audit";
import {
  RATE_LIMITS,
  checkRateLimit,
  clientIpFromRequest,
  tooManyRequestsResponse,
} from "@/lib/security/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ orderId: string }> },
) {
  if (!(await assertAdminApiSession())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const limited = await checkRateLimit(
    "adminRefund",
    `ip:${clientIpFromRequest(request)}`,
    RATE_LIMITS.adminRefund,
  );
  if (!limited.allowed) {
    return tooManyRequestsResponse();
  }

  const { orderId } = await context.params;

  let body: { amount?: number; restock?: boolean } = {};
  try {
    body = (await request.json()) as { amount?: number; restock?: boolean };
  } catch {
    // full refund default
  }

  const store = getOrderStore();
  const order = await store.get(orderId);
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  const isZelle = order.provider === "zelle";
  if (!isZelle && !order.transactionId) {
    return NextResponse.json(
      { error: "Order has no payment transaction id." },
      { status: 400 },
    );
  }
  if (
    order.paymentStatus !== "approved" &&
    order.paymentStatus !== "partially_refunded"
  ) {
    return NextResponse.json(
      { error: `Cannot refund order in status ${order.paymentStatus}.` },
      { status: 400 },
    );
  }

  const remaining = Math.max(0, order.total - order.refundedAmount);
  const amount =
    typeof body.amount === "number" && body.amount > 0
      ? Math.min(body.amount, remaining)
      : remaining;

  if (amount <= 0) {
    return NextResponse.json({ error: "Nothing left to refund." }, { status: 400 });
  }

  if (!isZelle) {
    const provider = getPaymentProviderByName(order.provider);
    if (!provider.refund) {
      return NextResponse.json(
        { error: "This order's payment provider does not support refunds." },
        { status: 501 },
      );
    }

    const outcome = await provider.refund({
      orderId: order.orderId,
      transactionId: order.transactionId ?? "",
      amount,
      currency: order.currency,
    });

    if (!outcome.ok) {
      return NextResponse.json(
        { error: outcome.message ?? "Refund failed." },
        { status: 402 },
      );
    }
  }

  const refundedAmount = order.refundedAmount + amount;
  const paymentStatus =
    refundedAmount >= order.total - 0.001 ? "refunded" : "partially_refunded";

  if (store.updateStatus) {
    await store.updateStatus(orderId, { paymentStatus, refundedAmount });
  }

  const shouldRestock =
    body.restock ??
    (paymentStatus === "refunded" &&
      (order.fulfillmentStatus === "unfulfilled" ||
        order.fulfillmentStatus === "processing" ||
        order.fulfillmentStatus === "cancelled"));
  if (shouldRestock) {
    for (const item of stockItemsFromOrder(order.items)) {
      await adjustStock(item.sku, item.qty, "refund_restock", {
        orderId,
        actor: "admin",
      }).catch((error) => {
        console.error(`Restock failed for ${item.sku}:`, error);
      });
    }
  }

  await enqueueOrderRefunded(
    orderId,
    amount,
    refundedAmount,
    paymentStatus === "partially_refunded",
  ).catch((error) => {
    console.error("Failed to enqueue order.refunded", error);
  });

  await writeAuditLog(
    {
      actor: "admin",
      action: "order.refund",
      entityType: "order",
      entityId: orderId,
      metadata: {
        amount,
        refundedAmount,
        paymentStatus,
        restocked: shouldRestock,
      },
    },
    request,
  );

  return NextResponse.json({
    ok: true,
    paymentStatus,
    refundedAmount,
    restocked: shouldRestock,
  });
}
