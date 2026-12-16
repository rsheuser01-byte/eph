import { NextResponse } from "next/server";
import { assertAdminApiSession } from "@/lib/admin/auth";
import { getOrderStore } from "@/lib/orders";
import { enqueueOrderPaid } from "@/lib/outbox/enqueue";
import { confirmManualPaidOrder } from "@/lib/payments/confirmManualPaidOrder";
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
    "adminPaid",
    `ip:${clientIpFromRequest(request)}`,
    RATE_LIMITS.adminPaid,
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
  if (order.provider !== "zelle") {
    return NextResponse.json(
      { error: "Only Zelle orders can be marked paid from admin." },
      { status: 400 },
    );
  }
  if (!store.updateStatus) {
    return NextResponse.json(
      { error: "Order store cannot update status." },
      { status: 501 },
    );
  }

  const result = await confirmManualPaidOrder(order, {
    orderStore: store,
    enqueuePaid: enqueueOrderPaid,
  });

  if (result.outcome === "invalid_status") {
    return NextResponse.json(
      { error: `Cannot mark paid from status ${result.paymentStatus}.` },
      { status: 400 },
    );
  }

  if (result.outcome === "inventory") {
    return NextResponse.json(
      {
        error:
          "Payment recorded but inventory could not be confirmed. Order flagged for review.",
      },
      { status: 409 },
    );
  }

  await writeAuditLog(
    {
      actor: "admin",
      action: "order.mark_paid",
      entityType: "order",
      entityId: orderId,
      metadata: {
        provider: order.provider,
        outcome: result.outcome,
      },
    },
    request,
  );

  return NextResponse.json({
    ok: true,
    paymentStatus: "approved",
    already: result.outcome === "already",
  });
}
