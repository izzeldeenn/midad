import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Compass } from "lucide-react";
import { Alert, Card, CardContent, buttonVariants } from "@midad/ui";
import { postIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchPostComments, fetchPostDetail, hydratePostViews } from "@/lib/community";
import { SetupNotice } from "@/components/ui/setup-notice";
import { PostCard } from "@/components/community/post-card";
import { CommentSection } from "@/components/community/comment-section";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const dict = await getDictionary(locale);
  return { title: dict.community.post.seoTitle };
}

export default async function PostDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale, id: rawId } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const query = await searchParams;

  const parsedId = postIdSchema.safeParse(rawId);
  if (!parsedId.success) notFound();
  const postId = parsedId.data;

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

  const supabase = session.supabase;
  const t = dict.community;
  const signedIn = Boolean(session.user);

  const [rawPost, comments] = await Promise.all([
    fetchPostDetail(supabase, postId),
    fetchPostComments(supabase, postId),
  ]);

  const detailPath = `/${locale}/feed/${postId}`;
  const viewer = session.user && session.profile
    ? {
        id: session.user.id,
        username: session.profile.username,
        displayName: session.profile.display_name,
        avatarUrl: session.profile.avatar_url,
      }
    : null;

  if (!rawPost) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <Compass className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {t.post.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.post.notFoundBody}
        </p>
        <Link
          href={`/${locale}/feed`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t.post.backToFeed}
        </Link>
      </div>
    );
  }

  const [post] = await hydratePostViews(
    supabase,
    [rawPost],
    session.user?.id ?? null,
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${locale}/feed`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t.post.backToFeed}
        </Link>
      </div>

      {query.created ? <Alert variant="success">{t.feed.created}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.feed.updated}</Alert> : null}

      {post?.isOwner && post.visibility === "private" ? (
        <Alert variant="warning">{t.post.privateNotice}</Alert>
      ) : null}
      {post?.isOwner && post.visibility === "unlisted" ? (
        <Alert variant="info">{t.post.unlistedNotice}</Alert>
      ) : null}

      {post ? (
        <PostCard
          locale={locale}
          dict={dict}
          post={post}
          signedIn={signedIn}
        />
      ) : (
        <Card>
          <CardContent className="px-6 py-10 text-center text-sm text-[var(--muted-foreground)]">
            {t.post.notFoundBody}
          </CardContent>
        </Card>
      )}

      {post ? (
        <CommentSection
          locale={locale}
          dict={dict}
          postId={post.id}
          initialComments={comments}
          signedIn={signedIn}
          viewer={viewer}
          loginNext={detailPath}
        />
      ) : null}
    </div>
  );
}
