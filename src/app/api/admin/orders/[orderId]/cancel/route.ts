import { NextResponse } from "next/server";
import { assertAdminApiSession } from "@/lib/admin/auth";
import { releaseReservations } from "@/lib/inventory/reservations";
import { getOrderStore } from "@/lib/orders";
import { enqueueOrderCancelled } from "@/lib/outbox/enqueue";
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
    "adminCancel",
    `ip:${clientIpFromRequest(request)}`,
    RATE_LIMITS.adminCancel,
  );
  if (!limited.allowed) {
    return tooManyRequestsResponse();
  }

  const { orderId } = await context.params;
  const store = getOrderStore();
  const order = await store.get(orderId);
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }
  if (!store.updateStatus) {
    return NextResponse.json(
      { error: "Order store cannot update status." },
      { status: 501 },
    );
  }

  const alreadyCancelled =
    order.paymentStatus === "cancelled" ||
    order.fulfillmentStatus === "cancelled";
  if (alreadyCancelled) {
    return NextResponse.json({
      ok: true,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      already: true,
    });
  }

  if (
    order.fulfillmentStatus === "shipped" ||
    order.fulfillmentStatus === "fulfilled"
  ) {
    return NextResponse.json(
      { error: "Shipped orders cannot be cancelled from this action." },
      { status: 400 },
    );
  }

  const isZelle = order.provider === "zelle";
  const unpaid =
    order.paymentStatus === "pending" ||
    order.paymentStatus === "review_required";

  if (!isZelle && unpaid && order.transactionId) {
    const provider = getPaymentProviderByName(order.provider);
    if (provider.cancel) {
      const outcome = await provider.cancel({
        orderId: order.orderId,
        transactionId: order.transactionId,
      });
      if (!outcome.ok) {
        return NextResponse.json(
          { error: outcome.message ?? "Cancel failed." },
          { status: 402 },
        );
      }
    }
  }

  // Unpaid Zelle never reserved or decremented stock — do not release or restock.
  if (!isZelle && unpaid) {
    await releaseReservations(orderId).catch((error) => {
      console.error(`Failed to release reservation for ${orderId}:`, error);
    });
  }

  const paymentStatus = unpaid ? "cancelled" : order.paymentStatus;
  await store.updateStatus(orderId, {
    paymentStatus,
    fulfillmentStatus: "cancelled",
  });

  await enqueueOrderCancelled(orderId).catch((error) => {
    console.error("Failed to enqueue order.cancelled", error);
  });

  await writeAuditLog(
    {
      actor: "admin",
      action: "order.cancel",
      entityType: "order",
      entityId: orderId,
      metadata: {
        provider: order.provider,
        paymentStatus,
        inventoryTouched: !isZelle && unpaid,
      },
    },
    request,
  );

  return NextResponse.json({
    ok: true,
    paymentStatus,
    fulfillmentStatus: "cancelled",
    already: false,
  });
}
