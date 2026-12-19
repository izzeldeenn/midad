import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./config";

export interface SessionUpdateResult {
  response: NextResponse;
  user: User | null;
}

function buildRequestHeaders(
  request: NextRequest,
  extraHeaders?: Record<string, string>,
): Headers {
  const headers = new Headers(request.headers);
  const cookieHeader = request.cookies
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
  if (cookieHeader) headers.set("cookie", cookieHeader);
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value);
    }
  }
  return headers;
}

export async function updateSession(
  request: NextRequest,
  extraRequestHeaders?: Record<string, string>,
): Promise<SessionUpdateResult> {
  let response = NextResponse.next({
    request: { headers: buildRequestHeaders(request, extraRequestHeaders) },
  });
  const env = getSupabaseEnv();

  if (!env.configured) {
    return { response, user: null };
  }

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request: {
            headers: buildRequestHeaders(request, extraRequestHeaders),
          },
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return { response, user };
  } catch {
    return { response, user: null };
  }
}
