import { NextResponse } from "next/server";
import { assertAdminApiSession } from "@/lib/admin/auth";
import { listAdminKitRows } from "@/lib/kits/publicOffers";
import { getKitMultiplier, setKitMultiplier } from "@/lib/kits/settings";
import { writeAuditLog } from "@/lib/security/audit";
import {
  RATE_LIMITS,
  checkRateLimit,
  clientIpFromRequest,
  tooManyRequestsResponse,
} from "@/lib/security/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await assertAdminApiSession())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const kitMultiplier = await getKitMultiplier();
  const kits = await listAdminKitRows(kitMultiplier);
  return NextResponse.json({ kitMultiplier, kits });
}

export async function POST(request: Request) {
  if (!(await assertAdminApiSession())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const limited = await checkRateLimit(
    "adminSettings",
    `ip:${clientIpFromRequest(request)}`,
    RATE_LIMITS.adminSettings,
  );
  if (!limited.allowed) {
    return tooManyRequestsResponse();
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }

  const saved = await setKitMultiplier(body.kitMultiplier);
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: saved.status });
  }

  await writeAuditLog(
    {
      actor: "admin",
      action: "settings.kit_multiplier",
      entityType: "store_settings",
      entityId: "kit_multiplier",
      metadata: { kitMultiplier: saved.value },
    },
    request,
  );

  const kits = await listAdminKitRows(saved.value);
  return NextResponse.json({ ok: true, kitMultiplier: saved.value, kits });
}
