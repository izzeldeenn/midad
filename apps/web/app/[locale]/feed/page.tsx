import Link from "next/link";
import { notFound } from "next/navigation";
import { Bookmark, Compass, Plus, Search, Users } from "lucide-react";
import {
  Alert,
  Card,
  CardContent,
  Input,
  buttonVariants,
} from "@midad/ui";
import { POST_FEED_PAGE_SIZE } from "@midad/shared";
import { formatNumber, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { getArtworkCategories } from "@/lib/artworks";
import {
  fetchFeedPosts,
  hydratePostViews,
  type CommunityPostView,
} from "@/lib/community";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import { PostCard } from "@/components/community/post-card";
import { PaginationNav } from "@/components/community/pagination-nav";

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const parsed = Number.parseInt(raw ?? "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 500);
}

export default async function FeedPage({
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

  const supabase = session.supabase;
  const t = dict.community.feed;
  const requestedPage = parsePage(query.page);
  const tab =
    (Array.isArray(query.tab) ? query.tab[0] : query.tab) === "following"
      ? "following"
      : "latest";
  const rawQuery = Array.isArray(query.q) ? query.q[0] : query.q;
  const searchQuery = (rawQuery ?? "").trim().slice(0, 100);
  const rawCategory = Array.isArray(query.category)
    ? query.category[0]
    : query.category;

  const categories = await getArtworkCategories(supabase);
  const activeCategory =
    categories.find((category) => category.slug === rawCategory) ?? null;

  const followingOnly = tab === "following";
  const signedIn = Boolean(session.user);
  const canLoad = !(followingOnly && !signedIn);

  let currentPage = requestedPage;
  let posts: CommunityPostView[] = [];
  let totalCount = 0;
  let failed = false;

  if (canLoad) {
    const feed = await fetchFeedPosts(supabase, {
      limit: POST_FEED_PAGE_SIZE,
      offset: (currentPage - 1) * POST_FEED_PAGE_SIZE,
      categorySlug: activeCategory?.slug ?? null,
      query: searchQuery || null,
      followingOnly,
    });
    failed = feed.failed;
    totalCount = feed.totalCount;

    const totalPagesNow = Math.max(
      1,
      Math.ceil(totalCount / POST_FEED_PAGE_SIZE),
    );
    if (currentPage > totalPagesNow && totalCount > 0) {
      currentPage = totalPagesNow;
      const clamped = await fetchFeedPosts(supabase, {
        limit: POST_FEED_PAGE_SIZE,
        offset: (currentPage - 1) * POST_FEED_PAGE_SIZE,
        categorySlug: activeCategory?.slug ?? null,
        query: searchQuery || null,
        followingOnly,
      });
      failed = failed || clamped.failed;
      totalCount = clamped.totalCount || totalCount;
      posts = await hydratePostViews(
        supabase,
        clamped.rows,
        session.user?.id ?? null,
      );
    } else {
      posts = await hydratePostViews(
        supabase,
        feed.rows,
        session.user?.id ?? null,
      );
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / POST_FEED_PAGE_SIZE));

  function feedHref(options: {
    tab?: "latest" | "following";
    category?: string | null;
    q?: string;
  }) {
    const search = new URLSearchParams();
    const nextTab = options.tab ?? tab;
    if (nextTab === "following") search.set("tab", "following");
    const nextCategory =
      options.category === undefined
        ? (activeCategory?.slug ?? null)
        : options.category;
    if (nextCategory) search.set("category", nextCategory);
    const nextQuery = options.q ?? searchQuery;
    if (nextQuery) search.set("q", nextQuery);
    const qs = search.toString();
    return `/${locale}/feed${qs ? `?${qs}` : ""}`;
  }

  const hasFilters = Boolean(activeCategory || searchQuery);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {t.title}
          </h1>
          <p className="text-[var(--muted-foreground)]">{t.subtitle}</p>
        </div>
        {signedIn ? (
          <Link
            href={`/${locale}/bookmarks`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Bookmark aria-hidden="true" />
            {t.bookmarksLink}
          </Link>
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{t.created}</Alert> : null}
      {query.deleted ? <Alert variant="success">{t.deleted}</Alert> : null}

      {signedIn && session.profile ? (
        <Card>
          <CardContent className="flex items-center gap-3 px-4 py-4 sm:px-5">
            <Avatar
              name={session.profile.display_name}
              src={session.profile.avatar_url}
              size="md"
            />
            <Link
              href={`/${locale}/feed/new`}
              className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 px-4 py-2.5 text-sm text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)]"
            >
              {dict.community.form.bodyPlaceholder}
            </Link>
            <Link
              href={`/${locale}/feed/new`}
              className={buttonVariants({ size: "sm" })}
            >
              <Plus aria-hidden="true" />
              {dict.community.form.createTitle}
            </Link>
          </CardContent>
        </Card>
      ) : !signedIn ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 px-5 py-5">
            <div className="space-y-1">
              <p className="font-semibold">{t.composerSignedOutTitle}</p>
              <p className="text-sm text-[var(--muted-foreground)]">
                {t.composerSignedOutBody}
              </p>
            </div>
            <Link
              href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/feed`)}`}
              className={buttonVariants({ size: "sm" })}
            >
              {t.composerCta}
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={feedHref({ tab: "latest" })}
          className={buttonVariants({
            variant: tab === "latest" ? "default" : "outline",
            size: "sm",
          })}
        >
          {t.latest}
        </Link>
        <Link
          href={feedHref({ tab: "following" })}
          className={buttonVariants({
            variant: tab === "following" ? "default" : "outline",
            size: "sm",
          })}
        >
          <Users aria-hidden="true" />
          {t.following}
        </Link>
      </div>

      <form
        method="get"
        action={`/${locale}/feed`}
        className="flex flex-wrap gap-2"
      >
        {tab === "following" ? (
          <input type="hidden" name="tab" value="following" />
        ) : null}
        {activeCategory ? (
          <input
            type="hidden"
            name="category"
            value={activeCategory.slug}
          />
        ) : null}
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-foreground)]"
            aria-hidden="true"
          />
          <Input
            name="q"
            defaultValue={searchQuery}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            maxLength={100}
            className="ps-9"
          />
        </div>
        <button
          type="submit"
          className={buttonVariants({ variant: "outline" })}
        >
          {t.searchAction}
        </button>
      </form>

      {categories.length > 0 ? (
        <div
          className="flex flex-wrap items-center gap-2"
          aria-label={t.filterByCategory}
        >
          <Link
            href={feedHref({ category: null })}
            className={buttonVariants({
              variant: activeCategory ? "outline" : "secondary",
              size: "sm",
            })}
          >
            {t.allCategories}
          </Link>
          {categories.map((category) => (
            <Link
              key={category.id}
              href={feedHref({ category: category.slug })}
              className={buttonVariants({
                variant:
                  activeCategory?.slug === category.slug
                    ? "secondary"
                    : "outline",
                size: "sm",
              })}
            >
              {locale === "ar" ? category.name_ar : category.name_en}
            </Link>
          ))}
        </div>
      ) : null}

      {failed ? (
        <Alert variant="destructive">{dict.errors.unexpected}</Alert>
      ) : null}

      {!canLoad ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
              <Users className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">
              {t.composerSignedOutTitle}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
              {t.composerSignedOutBody}
            </p>
            <Link
              href={`/${locale}/login?next=${encodeURIComponent(`/${locale}/feed?tab=following`)}`}
              className={`${buttonVariants({ size: "sm" })} mt-5`}
            >
              {t.composerCta}
            </Link>
          </CardContent>
        </Card>
      ) : posts.length === 0 && !failed ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
              <Compass className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">
              {hasFilters
                ? t.emptyTitle
                : followingOnly
                  ? t.emptyFollowingTitle
                  : t.emptyTitle}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
              {hasFilters
                ? t.emptyFiltered
                : followingOnly
                  ? t.emptyFollowingBody
                  : t.emptyBody}
            </p>
            {followingOnly && !hasFilters ? (
              <Link
                href={`/${locale}/search`}
                className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-5`}
              >
                {t.emptyFollowingCta}
              </Link>
            ) : null}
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
                signedIn={signedIn}
              />
            ))}
          </div>

          <PaginationNav
            basePath={`/${locale}/feed`}
            params={{
              tab: tab === "following" ? "following" : undefined,
              category: activeCategory?.slug ?? undefined,
              q: searchQuery || undefined,
            }}
            page={currentPage}
            totalPages={totalPages}
            locale={locale}
            labels={{
              nav: t.paginationLabel,
              previous: t.previousPage,
              next: t.nextPage,
              pageInfo: t.pageInfo,
            }}
          />

          {totalCount > 0 ? (
            <p className="text-center text-xs text-[var(--muted-foreground)]">
              {formatNumber(totalCount, locale)} {t.showingCount}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
