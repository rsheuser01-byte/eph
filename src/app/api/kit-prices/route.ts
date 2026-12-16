import { NextResponse } from "next/server";
import { listPublicKitOffers } from "@/lib/kits/publicOffers";
import {
  RATE_LIMITS,
  checkRateLimit,
  clientIpFromRequest,
  tooManyRequestsResponse,
} from "@/lib/security/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public kit list prices only — never cost or multiplier. */
export async function GET(request: Request) {
  const limited = await checkRateLimit(
    "kitPrices",
    `ip:${clientIpFromRequest(request)}`,
    RATE_LIMITS.kitPrices,
  );
  if (!limited.allowed) {
    return tooManyRequestsResponse();
  }

  const offers = await listPublicKitOffers();
  const slug = new URL(request.url).searchParams.get("slug")?.trim();
  const prices = slug
    ? offers.filter((offer) => offer.slug === slug)
    : offers;

  return NextResponse.json(
    { prices },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
