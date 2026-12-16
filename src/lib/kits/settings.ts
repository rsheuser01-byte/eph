import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  DEFAULT_KIT_MULTIPLIER,
  KIT_MULTIPLIER_SETTING_KEY,
  parseKitMultiplier,
} from "./pricing";

function isStoreSettingsEnabled(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}

/**
 * Live kit multiplier from store_settings. Applied to the current
 * single-vial list price. Defaults to 4.25 when unset, unreadable, or
 * Supabase is not configured (local/e2e).
 */
export async function getKitMultiplier(): Promise<number> {
  if (!isStoreSettingsEnabled()) {
    return DEFAULT_KIT_MULTIPLIER;
  }
  try {
    const client = getSupabaseAdmin();
    const { data, error } = await client
      .from("store_settings")
      .select("value")
      .eq("key", KIT_MULTIPLIER_SETTING_KEY)
      .maybeSingle();
    if (error || !data) {
      return DEFAULT_KIT_MULTIPLIER;
    }
    const parsed = parseKitMultiplier(
      (data as { value?: string | number }).value,
    );
    return parsed.ok ? parsed.value : DEFAULT_KIT_MULTIPLIER;
  } catch {
    return DEFAULT_KIT_MULTIPLIER;
  }
}

export async function setKitMultiplier(raw: unknown): Promise<
  { ok: true; value: number } | { ok: false; error: string; status: number }
> {
  const parsed = parseKitMultiplier(raw);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error, status: 400 };
  }
  if (!isStoreSettingsEnabled()) {
    return {
      ok: false,
      error: "Store settings require Supabase configuration.",
      status: 503,
    };
  }
  try {
    const client = getSupabaseAdmin();
    const { error } = await client.from("store_settings").upsert(
      {
        key: KIT_MULTIPLIER_SETTING_KEY,
        value: String(parsed.value),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
    if (error) {
      return { ok: false, error: error.message, status: 400 };
    }
    return { ok: true, value: parsed.value };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not save kit multiplier.",
      status: 400,
    };
  }
}
