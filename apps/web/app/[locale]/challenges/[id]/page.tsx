import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarDays,
  Heart,
  ImageOff,
  Trophy,
  Vote,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import {
  challengeIdSchema,
  type ChallengeStatus,
} from "@midad/shared";
import {
  formatDate,
  formatNumber,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession, isAdminSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import {
  fetchChallengeDetail,
  fetchChallengeSubmissions,
  type ChallengeSubmissionView,
} from "@/lib/challenges";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import { ReportForm } from "@/components/community/report-form";
import { ChallengeManagePanel } from "@/components/challenges/challenge-manage-panel";
import { SubmitEntryForm } from "@/components/challenges/submit-entry-form";
import {
  VoteButton,
  WithdrawButton,
} from "@/components/challenges/submission-actions";

function statusBadgeVariant(
  status: ChallengeStatus,
): "success" | "warning" | "secondary" | "outline" {
  switch (status) {
    case "open":
      return "success";
    case "voting":
      return "warning";
    case "draft":
      return "outline";
    default:
      return "secondary";
  }
}

async function fetchChallenge(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  id: string,
) {
  const parsed = challengeIdSchema.safeParse(id);
  if (!parsed.success) return null;
  return fetchChallengeDetail(supabase, parsed.data);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, id } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const dict = await getDictionary(locale);
  const supabase = await createClient();
  if (!supabase) return { title: dict.challenges.title };

  const challenge = await fetchChallenge(supabase, id);
  if (!challenge) return { title: dict.challenges.detail.notFoundTitle };

  return {
    title: challenge.title,
    description: challenge.description,
    openGraph: { title: challenge.title, type: "article" },
  };
}

export default async function ChallengeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale, id } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const query = await searchParams;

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

  const t = dict.challenges;
  const d = t.detail;
  const supabase = session.supabase;
  const challenge = await fetchChallenge(supabase, id);

  if (!challenge) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <Trophy className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {d.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{d.notFoundBody}</p>
        <Link
          href={`/${locale}/challenges`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.backToList}
        </Link>
      </div>
    );
  }

  const [submissions, ownArtworksRes] = await Promise.all([
    fetchChallengeSubmissions(supabase, challenge.id),
    session.user
      ? supabase
          .from("artworks")
          .select("id, title, category_id")
          .eq("user_id", session.user.id)
          .eq("visibility", "public")
          .order("created_at", { ascending: false })
          .limit(50)
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            title: string;
            category_id: string;
          }>,
        }),
  ]);

  const ownArtworks = (
    (ownArtworksRes.data ?? []) as Array<{
      id: string;
      title: string;
      category_id: string;
    }>
  )
    .filter(
      (artwork) =>
        !challenge.categoryId || artwork.category_id === challenge.categoryId,
    )
    .map((artwork) => ({ id: artwork.id, title: artwork.title }));

  const signedIn = Boolean(session.user);
  const ownSubmission = submissions.find((item) => item.isOwnSubmission) ?? null;
  const maxVotes =
    submissions.length > 0
      ? Math.max(...submissions.map((item) => item.voteCount))
      : 0;
  const categoryName =
    locale === "ar" ? challenge.categoryNameAr : challenge.categoryNameEn;
  const universityName =
    locale === "ar"
      ? challenge.universityNameAr
      : challenge.universityNameEn;
  const statusInfo =
    challenge.status === "open"
      ? d.openInfo
      : challenge.status === "voting"
        ? d.votingInfo
        : challenge.status === "closed"
          ? d.closedInfo
          : d.draftInfo;
  const canDeleteChallenge =
    (challenge.createdBy === session.user?.id &&
      challenge.status === "draft") ||
    isAdminSession(session);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${locale}/challenges`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t.backToList}
        </Link>
        {signedIn && challenge.createdBy !== session.user?.id ? (
          <ReportForm
            locale={locale}
            dict={dict}
            targetType="challenge"
            targetId={challenge.id}
          />
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{t.created}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updated}</Alert> : null}
      {query.submitted ? <Alert variant="success">{t.submitted}</Alert> : null}
      {query.managed ? <Alert variant="success">{t.managed}</Alert> : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statusBadgeVariant(challenge.status)}>
            {t.status[challenge.status]}
          </Badge>
          {categoryName ? (
            <Badge variant="secondary">
              {t.category}: {categoryName}
            </Badge>
          ) : null}
          <Badge variant="outline">
            {universityName ?? t.globalScope}
          </Badge>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {challenge.title}
        </h1>
        <p className="max-w-3xl whitespace-pre-line leading-8 text-[var(--muted-foreground)]">
          {challenge.description}
        </p>
        <Alert variant="info">{statusInfo}</Alert>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-1 px-4 py-4">
            <p className="text-xs font-semibold text-[var(--muted-foreground)]">
              {t.startsAt}
            </p>
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
              {formatDate(challenge.startsAt, locale)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 px-4 py-4">
            <p className="text-xs font-semibold text-[var(--muted-foreground)]">
              {t.submissionsDeadline}
            </p>
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
              {formatDate(challenge.submissionsDeadlineAt, locale)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 px-4 py-4">
            <p className="text-xs font-semibold text-[var(--muted-foreground)]">
              {t.votingDeadline}
            </p>
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <Vote className="size-4 shrink-0" aria-hidden="true" />
              {challenge.votingDeadlineAt
                ? formatDate(challenge.votingDeadlineAt, locale)
                : t.noVotingDeadline}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-1 px-4 py-4">
            <p className="text-xs font-semibold text-[var(--muted-foreground)]">
              {t.maxVotesLabel}
            </p>
            <p className="text-sm font-medium">
              {formatNumber(challenge.maxVotesPerUser, locale)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-2 px-5 py-4">
          <h2 className="font-semibold">{d.rulesTitle}</h2>
          <p className="whitespace-pre-line text-sm leading-7 text-[var(--muted-foreground)]">
            {challenge.rules || d.noRules}
          </p>
          {categoryName ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              {d.submitBody}
            </p>
          ) : null}
        </CardContent>
      </Card>

      {challenge.isManager ? (
        <Card>
          <CardContent className="px-5 py-5">
            <ChallengeManagePanel
              locale={locale}
              dict={dict}
              challengeId={challenge.id}
              status={challenge.status}
              canDelete={canDeleteChallenge}
            />
          </CardContent>
        </Card>
      ) : null}

      {challenge.status === "open" ? (
        <Card>
          <CardContent className="space-y-4 px-5 py-5">
            {!signedIn ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[var(--muted-foreground)]">
                  {d.loginToSubmit}
                </p>
                <Link
                  href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/challenges/${challenge.id}`)}`}
                  className={buttonVariants({ size: "sm" })}
                >
                  {d.loginCta}
                </Link>
              </div>
            ) : ownSubmission ? (
              <div className="space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    {d.alreadySubmittedTitle}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    {d.alreadySubmittedBody}
                  </p>
                </div>
                <WithdrawButton
                  locale={locale}
                  dict={dict}
                  submissionId={ownSubmission.id}
                  challengeId={challenge.id}
                />
              </div>
            ) : ownArtworks.length === 0 ? (
              <div className="space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    {d.noPublicArtworksTitle}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    {d.noPublicArtworksBody}
                  </p>
                </div>
                <Link
                  href={`/${locale}/settings/artworks/new`}
                  className={buttonVariants({ size: "sm" })}
                >
                  {d.addArtworkCta}
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold">
                    {d.submitTitle}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                    {d.submitBody}
                  </p>
                </div>
                <SubmitEntryForm
                  locale={locale}
                  dict={dict}
                  challengeId={challenge.id}
                  artworks={ownArtworks}
                />
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold tracking-tight">
          {challenge.status === "closed" ? d.resultsTitle : d.submissionsTitle}{" "}
          ({formatNumber(submissions.length, locale)})
        </h2>

        {submissions.length === 0 ? (
          <Card>
            <CardContent className="px-6 py-10 text-center text-sm leading-7 text-[var(--muted-foreground)]">
              {d.submissionsEmpty}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {submissions.map((submission) => (
              <SubmissionCard
                key={submission.id}
                locale={locale}
                dict={dict}
                challengeStatus={challenge.status}
                submission={submission}
                signedIn={signedIn}
                isWinner={
                  challenge.status === "closed" &&
                  maxVotes > 0 &&
                  submission.voteCount === maxVotes
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SubmissionCard({
  locale,
  dict,
  challengeStatus,
  submission,
  signedIn,
  isWinner,
}: {
  locale: Locale;
  dict: DictionaryType;
  challengeStatus: ChallengeStatus;
  submission: ChallengeSubmissionView;
  signedIn: boolean;
  isWinner: boolean;
}) {
  const d = dict.challenges.detail;

  return (
    <Card className="h-full overflow-hidden">
      <div className="flex aspect-[4/3] items-center justify-center bg-[var(--muted)]/40">
        {submission.coverUrl ? (
          <img
            decoding="async"
            loading="lazy"
            src={submission.coverUrl}
            alt={submission.artworkTitle}
            className="size-full object-cover"
          />
        ) : (
          <ImageOff
            className="size-8 text-[var(--muted-foreground)]"
            aria-hidden="true"
          />
        )}
      </div>
      <CardContent className="space-y-3 px-4 py-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {isWinner ? (
            <Badge variant="success">
              <Trophy className="size-3" aria-hidden="true" />
              {d.winnerBadge}
            </Badge>
          ) : null}
          {submission.isOwnSubmission ? (
            <Badge variant="default">{d.yourSubmissionBadge}</Badge>
          ) : null}
        </div>

        <Link
          href={`/${locale}/artworks/${submission.artworkId}`}
          className="block font-semibold leading-snug hover:underline"
        >
          {submission.artworkTitle}
        </Link>

        <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <Avatar
            name={submission.author.displayName}
            src={submission.author.avatarUrl}
            size="sm"
            className="size-6"
          />
          <Link
            href={`/${locale}/u/${submission.author.username}`}
            className="font-medium hover:underline"
          >
            {submission.author.displayName}
          </Link>
          <span>
            {formatDate(submission.createdAt, locale, {
              day: "numeric",
              month: "short",
            })}
          </span>
        </div>

        {submission.statement ? (
          <p className="line-clamp-3 text-sm leading-6 text-[var(--muted-foreground)]">
            {submission.statement}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          {challengeStatus === "voting" && signedIn && !submission.isOwnSubmission ? (
            <VoteButton
              locale={locale}
              dict={dict}
              submissionId={submission.id}
              initialVoted={submission.viewerVoted}
              initialCount={submission.voteCount}
            />
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)]">
              <Heart className="size-4" aria-hidden="true" />
              {formatNumber(submission.voteCount, locale)} {d.votesLabel}
            </span>
          )}
          <div className="flex items-center gap-1">
            <Link
              href={`/${locale}/artworks/${submission.artworkId}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              {d.viewArtwork}
            </Link>
            {signedIn && !submission.isOwnSubmission ? (
              <ReportForm
                locale={locale}
                dict={dict}
                targetType="challenge_submission"
                targetId={submission.id}
              />
            ) : null}
          </div>
        </div>
        {challengeStatus === "voting" && submission.isOwnSubmission ? (
          <p className="text-xs text-[var(--muted-foreground)]">
            {d.voteOwnHint}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

type DictionaryType = Awaited<ReturnType<typeof getDictionary>>;
