import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Pencil,
  Star,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  buttonVariants,
} from "@midad/ui";
import { lessonIdSchema } from "@midad/shared";
import { formatDate, formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchLessonDetail, fetchLessonResources } from "@/lib/learning";
import { getSignedLearningUrls } from "@/lib/storage";
import {
  DeleteLessonButton,
  DeleteResourceButton,
  LessonBookmarkButton,
  LessonCompletionButton,
  LessonRatingForm,
} from "@/components/learning/learning-actions";
import { AddResourceForm } from "@/components/learning/learning-forms";
import { SetupNotice } from "@/components/ui/setup-notice";

export default async function LessonDetailPage({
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

  const t = dict.learning;
  const d = t.lesson;
  const parsedId = lessonIdSchema.safeParse(id);
  const lesson = parsedId.success
    ? await fetchLessonDetail(session.supabase, parsedId.data)
    : null;
  if (!lesson) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <FileText className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{d.notFoundTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{d.notFoundBody}</p>
        <Link
          href={`/${locale}/learning`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.title}
        </Link>
      </div>
    );
  }

  const resources = await fetchLessonResources(session.supabase, lesson.id);
  const filePaths = resources
    .map((resource) => resource.storagePath)
    .filter((path): path is string => Boolean(path));
  const signedUrls = await getSignedLearningUrls(session.supabase, filePaths);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href={`/${locale}/learning/courses/${lesson.courseId}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
          {d.backToCourse}: {lesson.courseTitle}
        </Link>
        {lesson.isManager ? (
          <Link
            href={`/${locale}/learning/lessons/${lesson.id}/edit`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Pencil aria-hidden="true" />
            {d.edit}
          </Link>
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{d.createdTitle}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updatedSuccess}</Alert> : null}
      {query.resource_added ? (
        <Alert variant="success">{t.resourceAddedSuccess}</Alert>
      ) : null}
      {query.resource_deleted ? (
        <Alert variant="success">{t.resourceDeletedSuccess}</Alert>
      ) : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {lesson.completed ? (
            <Badge variant="success">
              <CheckCircle2 className="size-3" aria-hidden="true" />
              {d.completedBadge}
            </Badge>
          ) : null}
          {lesson.bookmarked ? (
            <Badge variant="secondary">{d.savedBadge}</Badge>
          ) : null}
          {lesson.durationMinutes ? (
            <Badge variant="outline">
              <Clock className="size-3" aria-hidden="true" />
              {lesson.durationMinutes} {d.durationMinutes}
            </Badge>
          ) : null}
          {lesson.ratingAverage !== null ? (
            <Badge variant="secondary">
              <Star className="size-3" aria-hidden="true" />
              {d.ratingAverage}: {lesson.ratingAverage.toFixed(1)} (
              {formatNumber(lesson.ratingCount, locale)} {t.ratingCountUnit})
            </Badge>
          ) : null}
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {lesson.title}
        </h1>
        <p className="text-xs text-[var(--muted-foreground)]">
          {lesson.courseTitle}
          {lesson.pathTitle ? ` · ${lesson.pathTitle}` : ""} ·{" "}
          {formatDate(lesson.createdAt, locale)}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{d.contentTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="whitespace-pre-line text-sm leading-8 text-[var(--foreground)]">
            {lesson.content}
          </div>
          {lesson.externalUrl ? (
            <a
              href={lesson.externalUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <ExternalLink aria-hidden="true" />
              {d.externalLink}
            </a>
          ) : null}
        </CardContent>
      </Card>

      {session.user ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.title}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-start gap-3">
              <LessonBookmarkButton
                locale={locale}
                dict={dict}
                lessonId={lesson.id}
                initialBookmarked={lesson.bookmarked}
              />
              <LessonCompletionButton
                locale={locale}
                dict={dict}
                lessonId={lesson.id}
                initialCompleted={lesson.completed}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{d.rateTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              <LessonRatingForm
                locale={locale}
                dict={dict}
                lessonId={lesson.id}
                currentRating={lesson.viewerRating}
              />
            </CardContent>
          </Card>
        </div>
      ) : (
        <Alert variant="info">
          <Link
            href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/learning/lessons/${lesson.id}`)}`}
            className="font-semibold underline"
          >
            {dict.nav.login}
          </Link>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{d.resourcesTitle}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {resources.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              {d.resourcesEmpty}
            </p>
          ) : (
            <ul className="space-y-2">
              {resources.map((resource) => {
                const href = resource.url
                  ? resource.url
                  : resource.storagePath
                    ? signedUrls[resource.storagePath]
                    : null;
                return (
                  <li
                    key={resource.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] px-3 py-2"
                  >
                    <span className="inline-flex items-center gap-2 text-sm font-medium">
                      <FileText className="size-4" aria-hidden="true" />
                      {resource.title}
                    </span>
                    <span className="flex items-center gap-2">
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          <ExternalLink aria-hidden="true" />
                          {resource.url ? d.externalLink : d.resourcesTitle}
                        </a>
                      ) : null}
                      {lesson.isManager ? (
                        <DeleteResourceButton
                          locale={locale}
                          dict={dict}
                          resourceId={resource.id}
                        />
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {lesson.isManager ? (
            <div className="space-y-4 border-t border-[var(--border)] pt-4">
              <AddResourceForm
                locale={locale}
                dict={dict}
                lessonId={lesson.id}
              />
              <DeleteLessonButton
                locale={locale}
                dict={dict}
                lessonId={lesson.id}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
