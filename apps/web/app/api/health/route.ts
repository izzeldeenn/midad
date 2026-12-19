import { NextResponse } from "next/server";
import { logEvent } from "@/lib/logger";
import { getSupabaseEnv } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

type CheckStatus = "ok" | "not_configured" | "error" | "timeout";

async function checkDatabase(): Promise<CheckStatus> {
  const env = getSupabaseEnv();
  if (!env.configured) return "not_configured";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(
      `${env.url.replace(/\/$/, "")}/rest/v1/universities?select=id&limit=1`,
      {
        headers: {
          apikey: env.anonKey,
          Authorization: `Bearer ${env.anonKey}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: controller.signal,
      },
    );
    return response.ok ? "ok" : "error";
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return "timeout";
    }
    return "error";
  } finally {
    clearTimeout(timeout);
  }
}

export async function GET() {
  const database = await checkDatabase();
  const healthy = database === "ok";
  const status = healthy ? "ok" : "degraded";

  if (!healthy) {
    logEvent("warn", "health_check_degraded", { database });
  }

  return NextResponse.json(
    {
      status,
      checks: { app: "ok", database },
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
