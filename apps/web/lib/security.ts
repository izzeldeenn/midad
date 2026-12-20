/**
 * Pure security helpers shared by proxy, route handlers and validation.
 */

/**
 * Returns true only for same-origin absolute paths safe to redirect to.
 * Rejects protocol-relative URLs, backslashes, control characters and
 * percent-encoded control characters/backslashes that browsers may normalise.
 */
export function isSafeInternalPath(
  raw: string | null | undefined,
): raw is string {
  if (!raw) return false;
  if (!raw.startsWith("/")) return false;
  if (raw.startsWith("//")) return false;
  if (raw.includes("\\")) return false;
  if (/[\u0000-\u001f\u007f]/.test(raw)) return false;
  if (/%5c/i.test(raw)) return false;
  if (/%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(raw)) return false;
  return true;
}

function originFromUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function websocketOriginFromUrl(raw: string | null | undefined): string | null {
  const origin = originFromUrl(raw);
  if (!origin) return null;
  return origin.replace(/^http:/, "ws:").replace(/^https:/, "wss:");
}

export function buildContentSecurityPolicy(options: {
  nonce: string;
  isDev: boolean;
  supabaseUrl?: string;
}): string {
  const { nonce, isDev, supabaseUrl } = options;
  const supabaseOrigin = originFromUrl(supabaseUrl);
  const supabaseWsOrigin = websocketOriginFromUrl(supabaseUrl);

  const connectSources = ["'self'"];
  if (supabaseOrigin) connectSources.push(supabaseOrigin);
  if (supabaseWsOrigin) connectSources.push(supabaseWsOrigin);
  if (isDev) connectSources.push("ws:", "wss:");

  const imgSources = [
    "'self'",
    "data:",
    "blob:",
    "https://*.supabase.co",
    // Public-domain (CC0) oil paintings from The Met Open Access, used on /developers.
    "https://images.metmuseum.org",
  ];
  if (supabaseOrigin) imgSources.push(supabaseOrigin);

  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${Array.from(new Set(imgSources)).join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${Array.from(new Set(connectSources)).join(" ")}`,
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // Only allow embedded external video players from allowlisted providers.
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ];
  if (!isDev) directives.push("upgrade-insecure-requests");

  return directives.join("; ");
}
