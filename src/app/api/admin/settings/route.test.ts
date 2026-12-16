import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetMemoryRateLimits } from "@/lib/security/rateLimit";

const assertAdminApiSession = vi.fn();
const writeAuditLog = vi.fn();
let storedMultiplier = 4.25;

vi.mock("@/lib/admin/auth", () => ({
  assertAdminApiSession: () => assertAdminApiSession(),
}));

vi.mock("@/lib/security/audit", () => ({
  writeAuditLog: (...args: unknown[]) => writeAuditLog(...args),
}));

vi.mock("@/lib/kits/settings", () => ({
  getKitMultiplier: async () => storedMultiplier,
  setKitMultiplier: async (raw: unknown) => {
    const { parseKitMultiplier } = await import("@/lib/kits/pricing");
    const parsed = parseKitMultiplier(raw);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error, status: 400 };
    }
    storedMultiplier = parsed.value;
    return { ok: true, value: parsed.value };
  },
}));

describe("POST /api/admin/settings", () => {
  beforeEach(() => {
    resetMemoryRateLimits();
    storedMultiplier = 4.25;
    assertAdminApiSession.mockReset();
    assertAdminApiSession.mockResolvedValue(true);
    writeAuditLog.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects a signed-out request", async () => {
    assertAdminApiSession.mockResolvedValue(false);
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kitMultiplier: 3.5 }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("saves a valid multiplier", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kitMultiplier: 3.5 }),
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { kitMultiplier: number };
    expect(body.kitMultiplier).toBe(3.5);
    expect(writeAuditLog).toHaveBeenCalled();
  });

  it("rejects an out-of-range multiplier", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      new Request("http://localhost/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kitMultiplier: 12 }),
      }),
    );
    expect(response.status).toBe(400);
  });
});
