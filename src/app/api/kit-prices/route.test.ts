import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetMemoryRateLimits } from "@/lib/security/rateLimit";
import { computeKitPrice } from "@/lib/kits/pricing";

vi.mock("@/lib/kits/settings", () => ({
  getKitMultiplier: async () => 4.25,
}));

describe("GET /api/kit-prices", () => {
  beforeEach(() => {
    resetMemoryRateLimits();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns computed kit prices without cost or multiplier", async () => {
    const { GET } = await import("./route");
    const response = await GET(
      new Request("http://localhost/api/kit-prices"),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      prices: Array<Record<string, unknown>>;
    };
    expect(body.prices.length).toBeGreaterThan(5);
    const glp3 = body.prices.find(
      (row) => row.slug === "glp-3" && row.size === "15mg",
    );
    expect(glp3).toEqual({
      slug: "glp-3",
      size: "15mg",
      kitPrice: computeKitPrice(99.99, 4.25),
    });
    for (const row of body.prices) {
      expect(Object.keys(row).sort()).toEqual(["kitPrice", "size", "slug"]);
    }
    const serialized = JSON.stringify(body);
    expect(serialized).not.toMatch(/multiplier/i);
    expect(serialized).not.toMatch(/"cost"/);
  });
});
