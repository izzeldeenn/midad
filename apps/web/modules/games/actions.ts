"use server";

import { revalidatePath } from "next/cache";
import { gameScoreSchema } from "@midad/shared";
import { defaultLocale, isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { enforceUserRateLimit } from "@/lib/rate-limit";
import { getSession } from "@/lib/session";
import { dictionaryError } from "@/lib/validation";

export async function saveGameScoreAction(
  localeRaw: string,
  gameKeyRaw: string,
  scoreRaw: number,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const locale = isLocale(localeRaw) ? localeRaw : defaultLocale;
  const dict = await getDictionary(locale);
  const session = await getSession();
  if (!session.configured || !session.supabase) {
    return { ok: false, message: dict.errors.supabase_not_configured };
  }
  if (!session.user) {
    return { ok: false, message: dict.errors.not_authenticated };
  }
  if (!enforceUserRateLimit("games:save_score", session.user.id, 30, 10 * 60_000)) {
    return { ok: false, message: dict.errors.rate_limited };
  }

  const parsed = gameScoreSchema.safeParse({
    gameKey: gameKeyRaw,
    score: scoreRaw,
  });
  if (!parsed.success) {
    return {
      ok: false,
      message: dictionaryError(
        dict,
        parsed.error.issues[0]?.message ?? "game_score_invalid",
        "game_score_invalid",
      ),
    };
  }

  const { error } = await session.supabase.rpc("record_game_score", {
    p_game_key: parsed.data.gameKey,
    p_score: parsed.data.score,
  });
  if (error) {
    return {
      ok: false,
      message: dictionaryError(dict, "game_score_save_failed", "game_score_save_failed"),
    };
  }

  revalidatePath(`/${locale}/games`);
  revalidatePath(`/${locale}/games/${parsed.data.gameKey}`);
  return { ok: true };
}
