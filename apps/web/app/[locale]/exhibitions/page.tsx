import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, Images } from "lucide-react";
import { Badge, Card, CardContent, buttonVariants } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { searchArtworks, type SearchArtworkRow } from "@/lib/community";
import { getSignedMediaUrls } from "@/lib/storage";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";

const PAGE_SIZE = 24;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ar";
  const dict = await getDictionary(locale);
  return {
    title: dict.exhibitions.title,
    description: dict.exhibitions.subtitle,
  };
}

function ArtworkCard({
  locale,
  artwork,
  coverUrl,
}: {
  locale: Locale;
  artwork: SearchArtworkRow;
  coverUrl: string | null;
}) {
  const categoryName =
    locale === "ar" ? artwork.category_name_ar : artwork.category_name_en;

  return (
    <Card className="overflow-hidden">
      <Link
        href={`/${locale}/artworks/${artwork.id}`}
        className="block aspect-[4/5] overflow-hidden bg-[var(--muted)]"
      >
        {coverUrl ? (
          <img
            decoding="async"
            src={coverUrl}
            alt={artwork.title}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 hover:scale-[1.03]"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-[var(--muted-foreground)]">
            <Images className="size-8" aria-hidden="true" />
          </span>
        )}
      </Link>
      <CardContent className="space-y-2.5 px-4 py-4">
        <div>
          <Link
            href={`/${locale}/artworks/${artwork.id}`}
            className="font-display text-lg font-semibold leading-snug hover:underline"
          >
            {artwork.title}
          </Link>
          {artwork.year || artwork.materials ? (
            <p className="mt-1 line-clamp-1 text-xs text-[var(--muted-foreground)]">
              {[artwork.year, artwork.materials].filter(Boolean).join(" · ")}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
          <Avatar
            name={artwork.author_display_name}
            src={artwork.author_avatar_url}
            size="sm"
          />
          <Link
            href={`/${locale}/u/${artwork.author_username}`}
            className="truncate hover:underline"
          >
            {artwork.author_display_name}
          </Link>
        </div>
        {categoryName ? (
          <Badge variant="secondary">{categoryName}</Badge>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default async function ExhibitionsPage({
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

  const t = dict.exhibitions;
  const supabase = session.supabase;

  const rawPage = Array.isArray(query.page) ? query.page[0] : query.page;
  const parsedPage = Number.parseInt(rawPage ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const offset = (page - 1) * PAGE_SIZE;

  // Fetch one extra row to detect whether a next page exists.
  const fetched = await searchArtworks(
    supabase,
    "",
    PAGE_SIZE + 1,
    offset,
  );
  const hasNext = fetched.length > PAGE_SIZE;
  const artworks = fetched.slice(0, PAGE_SIZE);

  const coverPaths = artworks
    .map((artwork) => artwork.cover_path)
    .filter((path): path is string => Boolean(path));
  const signedUrls = await getSignedMediaUrls(supabase, coverPaths);

  const PrevIcon = locale === "ar" ? ArrowRight : ArrowLeft;
  const NextIcon = locale === "ar" ? ArrowLeft : ArrowRight;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-1.5">
        <h1 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          <Images
            className="size-8 text-[var(--primary)]"
            aria-hidden="true"
          />
          {t.title}
        </h1>
        <p className="max-w-2xl text-[var(--muted-foreground)]">
          {t.subtitle}
        </p>
      </div>

      {artworks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
              <Images className="size-7" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold">
              {t.galleryEmptyTitle}
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
              {t.galleryEmptyBody}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {artworks.map((artwork) => (
              <ArtworkCard
                key={artwork.id}
                locale={locale}
                artwork={artwork}
                coverUrl={
                  artwork.cover_path
                    ? (signedUrls[artwork.cover_path] ?? null)
                    : null
                }
              />
            ))}
          </div>

          {page > 1 || hasNext ? (
            <nav
              aria-label={t.paginationLabel}
              className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-5"
            >
              {page > 1 ? (
                <Link
                  href={`/${locale}/exhibitions?page=${page - 1}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <PrevIcon aria-hidden="true" />
                  {t.previousPage}
                </Link>
              ) : (
                <span />
              )}
              {hasNext ? (
                <Link
                  href={`/${locale}/exhibitions?page=${page + 1}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {t.nextPage}
                  <NextIcon aria-hidden="true" />
                </Link>
              ) : null}
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
