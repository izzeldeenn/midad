import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, locales } from "@/lib/i18n/config";
import {
  buildContentSecurityPolicy,
  isSafeInternalPath,
} from "@/lib/security";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { updateSession } from "@/lib/supabase/proxy";

const PROTECTED_SEGMENTS = ["onboarding", "settings", "admin", "bookmarks"];

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
}

function detectLocale(request: NextRequest): string {
  const cookieLocale = request.cookies.get("NEXT_LOCALE")?.value;
  if (isLocale(cookieLocale)) return cookieLocale;

  const acceptLanguage = request.headers.get("accept-language") ?? "";
  const preferred = acceptLanguage
    .split(",")
    .map((part) => part.trim().split(";")[0]?.slice(0, 2).toLowerCase())
    .find((code) => code && (locales as readonly string[]).includes(code));
  if (isLocale(preferred)) return preferred;

  return defaultLocale;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Auth callback and API routes handle their own logic.
  if (pathname.startsWith("/auth/") || pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildContentSecurityPolicy({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    supabaseUrl: getSupabaseEnv().url,
  });

  const segments = pathname.split("/").filter(Boolean);
  const firstSegment = segments[0];

  if (!isLocale(firstSegment)) {
    const locale = detectLocale(request);
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    url.search = search;
    const redirect = NextResponse.redirect(url);
    redirect.headers.set("Content-Security-Policy", csp);
    redirect.cookies.set("NEXT_LOCALE", locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
    return redirect;
  }

  const locale = firstSegment;
  const pathWithoutLocale = `/${segments.slice(1).join("/")}`;
  const isProtected = PROTECTED_SEGMENTS.some(
    (protectedSegment) =>
      pathWithoutLocale === `/${protectedSegment}` ||
      pathWithoutLocale.startsWith(`/${protectedSegment}/`),
  );

  const { response, user } = await updateSession(request, {
    "x-nonce": nonce,
    "x-locale": locale,
    "Content-Security-Policy": csp,
  });
  response.headers.set("Content-Security-Policy", csp);

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/login`;
    const safeNext = isSafeInternalPath(pathWithoutLocale + search)
      ? pathWithoutLocale + search
      : `/${locale}`;
    url.search = `?next=${encodeURIComponent(safeNext)}`;
    const redirect = NextResponse.redirect(url);
    redirect.headers.set("Content-Security-Policy", csp);
    copyCookies(response, redirect);
    return redirect;
  }

  if (
    user &&
    (pathWithoutLocale === "/login" || pathWithoutLocale === "/register")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}`;
    url.search = "";
    const redirect = NextResponse.redirect(url);
    redirect.headers.set("Content-Security-Policy", csp);
    copyCookies(response, redirect);
    return redirect;
  }

  // Keep the locale cookie in sync with explicit locale routes.
  if (request.cookies.get("NEXT_LOCALE")?.value !== locale) {
    response.cookies.set("NEXT_LOCALE", locale, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|webmanifest)$).*)",
  ],
};
