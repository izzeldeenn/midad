import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Image as ImageIcon, Search as SearchIcon } from "lucide-react";
import {
  Card,
  CardContent,
  Input,
  buttonVariants,
} from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { getSignedMediaUrls } from "@/lib/storage";
import {
  fetchFeedPosts,
  hydratePostViews,
  searchArtworks,
  searchPublicProfiles,
  type CommunityPostView,
  type PublicProfileSearchRow,
  type SearchArtworkRow,
} from "@/lib/community";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import { PostCard } from "@/components/community/post-card";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const dict = await getDictionary(locale);
  return { title: dict.community.search.title };
}

export default async function SearchPage({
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
  const t = dict.community.search;
  const rawQuery = Array.isArray(query.q) ? query.q[0] : query.q;
  const q = (rawQuery ?? "").trim().slice(0, 100);

  let posts: CommunityPostView[] = [];
  let artworks: SearchArtworkRow[] = [];
  let people: PublicProfileSearchRow[] = [];
  let artworkUrls: Record<string, string> = {};

  if (q) {
    const [feed, artworkRows, profileRows] = await Promise.all([
      fetchFeedPosts(supabase, { limit: 6, offset: 0, query: q }),
      searchArtworks(supabase, q, 6),
      searchPublicProfiles(supabase, q, 8),
    ]);

    posts = await hydratePostViews(
      supabase,
      feed.failed ? [] : feed.rows,
      session.user?.id ?? null,
    );
    artworks = artworkRows;
    people = profileRows;
    artworkUrls = await getSignedMediaUrls(
      supabase,
      artworks
        .map((item) => item.cover_path)
        .filter((path): path is string => Boolean(path)),
    );
  }

  const hasResults =
    posts.length > 0 || artworks.length > 0 || people.length > 0;

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {t.title}
        </h1>
        <p className="text-[var(--muted-foreground)]">{t.subtitle}</p>
      </div>

      <form
        method="get"
        action={`/${locale}/search`}
        className="flex flex-wrap gap-2"
      >
        <div className="relative min-w-0 flex-1">
          <SearchIcon
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-foreground)]"
            aria-hidden="true"
          />
          <Input
            name="q"
            defaultValue={q}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            maxLength={100}
            className="ps-9"
            required
          />
        </div>
        <button type="submit" className={buttonVariants()}>
          {t.submit}
        </button>
      </form>

      {!q ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
              <SearchIcon className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">
              {t.promptTitle}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
              {t.promptBody}
            </p>
          </CardContent>
        </Card>
      ) : !hasResults ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
              <SearchIcon className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">
              {t.noResultsTitle}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
              {t.noResultsBody}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-10">
          <p className="text-sm text-[var(--muted-foreground)]">
            {t.resultsFor}{" "}
            <span className="font-semibold text-[var(--foreground)]">
              &ldquo;{q}&rdquo;
            </span>
          </p>

          <section className="space-y-4">
            <h2 className="text-xl font-bold">{t.postsTitle}</h2>
            {posts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-4 py-6 text-center text-sm text-[var(--muted-foreground)]">
                {t.noPosts}
              </p>
            ) : (
              <div className="space-y-5">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    locale={locale}
                    dict={dict}
                    post={post}
                    signedIn={Boolean(session.user)}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold">{t.artworksTitle}</h2>
            {artworks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-4 py-6 text-center text-sm text-[var(--muted-foreground)]">
                {t.noArtworks}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {artworks.map((artwork) => {
                  const coverUrl = artwork.cover_path
                    ? (artworkUrls[artwork.cover_path] ?? null)
                    : null;
                  const categoryName =
                    locale === "ar"
                      ? (artwork.category_name_ar ?? artwork.category_slug)
                      : (artwork.category_name_en ?? artwork.category_slug);
                  return (
                    <Link
                      key={artwork.id}
                      href={`/${locale}/artworks/${artwork.id}`}
                      className="group overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)] transition-shadow hover:shadow-md"
                    >
                      <div className="flex aspect-[4/3] items-center justify-center bg-[var(--muted)]">
                        {coverUrl ? (
                          <img
                            decoding="async"
                            src={coverUrl}
                            alt={artwork.title}
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : (
                          <ImageIcon
                            className="size-7 text-[var(--muted-foreground)]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <div className="space-y-1 p-3">
                        <p className="truncate text-sm font-semibold">
                          {artwork.title}
                        </p>
                        <p className="truncate text-xs text-[var(--muted-foreground)]">
                          {artwork.author_display_name}
                          {categoryName ? ` · ${categoryName}` : ""}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold">{t.peopleTitle}</h2>
            {people.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-4 py-6 text-center text-sm text-[var(--muted-foreground)]">
                {t.noPeople}
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {people.map((person) => (
                  <div
                    key={person.id}
                    className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-4"
                  >
                    <Avatar
                      name={person.display_name}
                      src={person.avatar_url}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {person.display_name}
                      </p>
                      <p
                        dir="ltr"
                        className="truncate text-xs text-[var(--muted-foreground)]"
                      >
                        @{person.username}
                      </p>
                      {person.bio ? (
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--muted-foreground)]">
                          {person.bio}
                        </p>
                      ) : null}
                      <Link
                        href={`/${locale}/u/${person.username}`}
                        className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-2`}
                      >
                        {t.viewProfile}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
