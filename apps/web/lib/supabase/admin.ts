import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./config";

/**
 * Service-role client. Only import this from trusted server code.
 * Returns null if the service role key is not configured.
 */
export function createAdminClient() {
  const env = getSupabaseEnv();
  // Supports both the new secret key name and the legacy service role key.
  const serviceRoleKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!env.configured || !serviceRoleKey || serviceRoleKey.startsWith("your-")) {
    return null;
  }

  return createSupabaseClient(env.url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
