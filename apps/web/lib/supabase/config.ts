export interface SupabaseEnv {
  url: string;
  anonKey: string;
  configured: boolean;
}

export function getSupabaseEnv(): SupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  // Supports both the new publishable key name and the legacy anon key name.
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  const configured =
    url.startsWith("http") &&
    /^https?:\/\/.+/.test(url) &&
    anonKey.length > 20 &&
    !anonKey.startsWith("your-");

  return { url, anonKey, configured };
}

export function getSiteUrl(fallbackOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (fallbackOrigin) return fallbackOrigin.replace(/\/$/, "");
  return "http://localhost:3000";
}
