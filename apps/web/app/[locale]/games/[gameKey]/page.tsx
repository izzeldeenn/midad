import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trophy } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  buttonVariants,
} from "@midad/ui";
import { GAME_KEYS, type GameKey } from "@midad/shared";
import { formatDate, formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchGameLeaderboard, fetchMyGameStats } from "@/lib/games";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import { GamePlayer } from "@/components/games/game-player";

export default async function GameDetailPage({
  params,
}: {
  params: Promise<{ locale: string; gameKey: string }>;
}) {
  const { locale: rawLocale, gameKey: rawGameKey } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  if (!(GAME_KEYS as readonly string[]).includes(rawGameKey)) notFound();
  const gameKey = rawGameKey as GameKey;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);
  if (!session.configured || !session.supabase) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <SetupNotice
          title={dict.common.notConfiguredTitle}
          body={dict.common.notConfiguredBody}
        />
      </div>
    );
  }

  const t = dict.games;
  const [leaderboard, stats] = await Promise.all([
    fetchGameLeaderboard(session.supabase, gameKey, 10),
    session.user
      ? fetchMyGameStats(session.supabase, session.user.id)
      : Promise.resolve(null),
  ]);
  const initialBest = stats?.[gameKey]?.plays
    ? stats[gameKey].bestScore
    : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <Link
        href={`/${locale}/games`}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
        {t.backToGames}
      </Link>

      <GamePlayer
        locale={locale}
        dict={dict}
        gameKey={gameKey}
        initialBest={initialBest}
        signedIn={Boolean(session.user)}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Trophy className="size-4 text-[var(--warning)]" aria-hidden="true" />
            {t.leaderboardTitle}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {leaderboard.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              {t.leaderboardEmpty}
            </p>
          ) : (
            <ol className="space-y-2">
              {leaderboard.map((entry) => (
                <li
                  key={entry.userId}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] px-3 py-2"
                >
                  <Badge variant={entry.rank <= 3 ? "warning" : "outline"}>
                    {formatNumber(entry.rank, locale)}
                  </Badge>
                  <Link
                    href={`/${locale}/u/${entry.username}`}
                    className="flex min-w-0 flex-1 items-center gap-2 hover:underline"
                  >
                    <Avatar
                      name={entry.displayName}
                      src={entry.avatarUrl}
                      size="sm"
                    />
                    <span className="truncate text-sm font-medium">
                      {entry.displayName}
                    </span>
                    <span className="truncate text-xs text-[var(--muted-foreground)]">
                      @{entry.username}
                    </span>
                  </Link>
                  <span className="text-sm font-semibold">
                    {formatNumber(entry.bestScore, locale)} {t.points}
                  </span>
                  <span className="text-xs text-[var(--muted-foreground)]">
                    {formatDate(entry.achievedAt, locale)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
