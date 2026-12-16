import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_KIT_MULTIPLIER } from "./pricing";

describe("getKitMultiplier", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it("returns 4.25 when Supabase is not configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const { getKitMultiplier } = await import("./settings");
    expect(await getKitMultiplier()).toBe(DEFAULT_KIT_MULTIPLIER);
  });

  it("reads a stored multiplier from store_settings", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role");
    vi.resetModules();
    vi.doMock("@/lib/supabase/admin", () => ({
      getSupabaseAdmin: () => ({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { value: "3.5" },
                error: null,
              }),
            }),
          }),
        }),
      }),
    }));
    const { getKitMultiplier } = await import("./settings");
    expect(await getKitMultiplier()).toBe(3.5);
  });
});
