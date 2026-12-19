import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Gamepad2, Trophy } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { GAME_KEYS } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchMyGameStats } from "@/lib/games";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function GamesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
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
  const stats =
    session.user && session.supabase
      ? await fetchMyGameStats(session.supabase, session.user.id)
      : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <div className="max-w-2xl space-y-2">
        <Badge variant="outline">
          <Gamepad2 className="size-3" aria-hidden="true" />
          {t.eyebrow}
        </Badge>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {t.title}
        </h1>
        <p className="leading-8 text-[var(--muted-foreground)]">{t.subtitle}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {GAME_KEYS.map((gameKey) => {
          const info = t.games[gameKey];
          const stat = stats?.[gameKey];
          return (
            <Card key={gameKey} className="flex h-full flex-col">
              <CardContent className="flex flex-1 flex-col gap-3 px-5 py-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="font-display text-xl font-bold">
                      {info.name}
                    </h2>
                    <p className="text-sm leading-7 text-[var(--muted-foreground)]">
                      {info.description}
                    </p>
                  </div>
                  <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-strong)]">
                    <Trophy className="size-5" aria-hidden="true" />
                  </span>
                </div>
                {stat && session.user ? (
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {t.yourBest}:{" "}
                    <span className="font-semibold">
                      {stat.plays > 0 ? stat.bestScore : t.noBest}
                    </span>
                  </p>
                ) : null}
                <div className="mt-auto pt-2">
                  <Link
                    href={`/${locale}/games/${gameKey}`}
                    className={buttonVariants()}
                  >
                    {t.play}
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Alert variant="info">
        <p className="flex items-start gap-2 text-sm">
          <Award className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            {t.achievementHint} {t.masterHint}
          </span>
        </p>
      </Alert>
    </div>
  );
}
