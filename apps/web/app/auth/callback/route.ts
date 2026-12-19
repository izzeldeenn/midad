import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { isLocale } from "@/lib/i18n/config";
import { isSafeInternalPath } from "@/lib/security";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const requestedLocale = searchParams.get("locale");
  const locale = isLocale(requestedLocale) ? requestedLocale : "ar";
  const rawNext = searchParams.get("next");
  const safeNext = isSafeInternalPath(rawNext)
    ? rawNext
    : `/${locale}/onboarding`;

  const env = getSupabaseEnv();
  if (!env.configured) {
    return NextResponse.redirect(new URL(`/${locale}/login?error=config`, origin));
  }

  let response = NextResponse.redirect(new URL(safeNext, origin));
  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  try {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return response;
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type as "signup" | "recovery" | "email_change" | "invite" | "magiclink",
      });
      if (!error) return response;
    }
  } catch {
    // Fall through to error redirect.
  }

  response = NextResponse.redirect(
    new URL(`/${locale}/login?error=callback`, origin),
  );
  return response;
}
