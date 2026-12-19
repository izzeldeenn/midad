import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Bookmark } from "lucide-react";
import {
  Alert,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { POST_FEED_PAGE_SIZE } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import {
  fetchFeedPosts,
  hydratePostViews,
  type CommunityPostView,
} from "@/lib/community";
import { SetupNotice } from "@/components/ui/setup-notice";
import { PostCard } from "@/components/community/post-card";
import { PaginationNav } from "@/components/community/pagination-nav";

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number.parseInt(raw ?? "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 500);
}

export default async function BookmarksPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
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

  if (!session.user) {
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/bookmarks`)}`,
    );
  }

  const supabase = session.supabase;
  const t = dict.community.bookmarks;

  let currentPage = parsePage(query.page);
  const feed = await fetchFeedPosts(supabase, {
    limit: POST_FEED_PAGE_SIZE,
    offset: (currentPage - 1) * POST_FEED_PAGE_SIZE,
    bookmarkedOnly: true,
  });

  let totalCount = feed.totalCount;
  let failed = feed.failed;
  let posts: CommunityPostView[] = [];

  const totalPages = Math.max(1, Math.ceil(totalCount / POST_FEED_PAGE_SIZE));
  if (currentPage > totalPages && totalCount > 0) {
    currentPage = totalPages;
    const clamped = await fetchFeedPosts(supabase, {
      limit: POST_FEED_PAGE_SIZE,
      offset: (currentPage - 1) * POST_FEED_PAGE_SIZE,
      bookmarkedOnly: true,
    });
    failed = failed || clamped.failed;
    totalCount = clamped.totalCount || totalCount;
    posts = await hydratePostViews(
      supabase,
      clamped.rows,
      session.user.id,
    );
  } else {
    posts = await hydratePostViews(
      supabase,
      feed.rows,
      session.user.id,
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {t.title}
        </h1>
        <p className="text-[var(--muted-foreground)]">{t.subtitle}</p>
      </div>

      {failed ? (
        <Alert variant="destructive">{dict.errors.unexpected}</Alert>
      ) : posts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
              <Bookmark className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">
              {t.emptyTitle}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
              {t.emptyBody}
            </p>
            <Link
              href={`/${locale}/feed`}
              className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-5`}
            >
              {t.browseFeed}
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-5">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                locale={locale}
                dict={dict}
                post={post}
                signedIn
                refreshOnBookmarkChange
              />
            ))}
          </div>

          <PaginationNav
            basePath={`/${locale}/bookmarks`}
            page={currentPage}
            totalPages={totalPages}
            locale={locale}
            labels={{
              nav: dict.community.feed.paginationLabel,
              previous: dict.community.feed.previousPage,
              next: dict.community.feed.nextPage,
              pageInfo: dict.community.feed.pageInfo,
            }}
          />
        </>
      )}
    </div>
  );
}
