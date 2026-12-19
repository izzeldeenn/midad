import type { SupabaseClient } from "@supabase/supabase-js";
import type { GameKey } from "@midad/shared";

export interface LeaderboardEntry {
  gameKey: GameKey;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bestScore: number;
  achievedAt: string;
  rank: number;
}

export async function fetchGameLeaderboard(
  supabase: SupabaseClient,
  gameKey: GameKey,
  limit = 10,
): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase.rpc("get_game_leaderboard", {
    p_game_key: gameKey,
    p_limit: limit,
  });
  if (error || !Array.isArray(data)) return [];
  return (
    data as unknown as Array<{
      game_key: GameKey;
      user_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      best_score: number;
      achieved_at: string;
      rank: number;
    }>
  ).map((row) => ({
    gameKey: row.game_key,
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    bestScore: row.best_score,
    achievedAt: row.achieved_at,
    rank: row.rank,
  }));
}

export interface GameStat {
  gameKey: GameKey;
  bestScore: number;
  plays: number;
}

export async function fetchMyGameStats(
  supabase: SupabaseClient,
  userId: string,
): Promise<Record<GameKey, GameStat>> {
  const stats: Record<GameKey, GameStat> = {
    color_master: { gameKey: "color_master", bestScore: 0, plays: 0 },
    composition_challenge: {
      gameKey: "composition_challenge",
      bestScore: 0,
      plays: 0,
    },
    shape_puzzle: { gameKey: "shape_puzzle", bestScore: 0, plays: 0 },
    art_quiz: { gameKey: "art_quiz", bestScore: 0, plays: 0 },
  };
  const { data, error } = await supabase
    .from("game_scores")
    .select("game_key, score")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error || !Array.isArray(data)) return stats;
  for (const row of data as Array<{ game_key: GameKey; score: number }>) {
    const current = stats[row.game_key];
    if (!current) continue;
    current.plays += 1;
    if (row.score > current.bestScore) current.bestScore = row.score;
  }
  return stats;
}
