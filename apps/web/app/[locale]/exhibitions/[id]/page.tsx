import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarDays,
  Images,
  Pencil,
  Search,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  buttonVariants,
} from "@midad/ui";
import { exhibitionIdSchema } from "@midad/shared";
import {
  formatDate,
  formatNumber,
  isLocale,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import {
  fetchExhibitionArtworks,
  fetchExhibitionDetail,
} from "@/lib/exhibitions";
import { getSignedMediaUrls } from "@/lib/storage";
import { Avatar } from "@/components/ui/avatar";
import { SetupNotice } from "@/components/ui/setup-notice";
import { ExhibitionManagePanel } from "@/components/exhibitions/exhibition-manage-panel";
import {
  AddExhibitionArtworkForm,
  RemoveExhibitionArtworkButton,
  type CuratableArtworkOption,
} from "@/components/exhibitions/exhibition-artwork-forms";

interface CuratableArtworkRow {
  id: string;
  title: string;
  author_username: string;
}

function statusBadgeVariant(
  status: string,
): "success" | "secondary" | "outline" {
  switch (status) {
    case "published":
      return "success";
    case "draft":
      return "outline";
    default:
      return "secondary";
  }
}

async function fetchExhibition(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  id: string,
) {
  const parsed = exhibitionIdSchema.safeParse(id);
  if (!parsed.success) return null;
  return fetchExhibitionDetail(supabase, parsed.data);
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
  if (!supabase) return { title: dict.exhibitions.title };

  const exhibition = await fetchExhibition(supabase, id);
  if (!exhibition) return { title: dict.exhibitions.detail.notFoundTitle };

  return {
    title: exhibition.title,
    description: exhibition.description,
    openGraph: { title: exhibition.title, type: "article" },
  };
}

export default async function ExhibitionDetailPage({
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

  const t = dict.exhibitions;
  const d = t.detail;
  const supabase = session.supabase;
  const exhibition = await fetchExhibition(supabase, id);

  if (!exhibition) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <Images className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {d.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{d.notFoundBody}</p>
        <Link
          href={`/${locale}/exhibitions`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.backToList}
        </Link>
      </div>
    );
  }

  const artworks = await fetchExhibitionArtworks(supabase, exhibition.id);
  const rawArtworkQuery = Array.isArray(query.artworkQ)
    ? query.artworkQ[0]
    : query.artworkQ;
  const artworkQuery = (rawArtworkQuery ?? "").trim();

  let candidates: CuratableArtworkOption[] = [];
  if (exhibition.isManager) {
    const { data } = await supabase.rpc("search_artworks", {
      p_query: artworkQuery,
      p_limit: 30,
      p_offset: 0,
    });
    const existingIds = new Set(artworks.map((item) => item.artworkId));
    candidates = ((data ?? []) as unknown as CuratableArtworkRow[])
      .filter((row) => !existingIds.has(row.id))
      .map((row) => ({
        id: row.id,
        title: row.title,
        authorUsername: row.author_username,
      }));
  }

  const mediaPaths = [
    ...(exhibition.coverPath ? [exhibition.coverPath] : []),
    ...artworks
      .map((item) => item.coverPath)
      .filter((path): path is string => Boolean(path)),
  ];
  const signedUrls = await getSignedMediaUrls(supabase, mediaPaths);
  const coverUrl = exhibition.coverPath
    ? (signedUrls[exhibition.coverPath] ?? null)
    : null;

  const universityName =
    locale === "ar"
      ? exhibition.universityNameAr
      : exhibition.universityNameEn;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${locale}/exhibitions`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t.backToList}
        </Link>
        {exhibition.isManager ? (
          <Link
            href={`/${locale}/exhibitions/${exhibition.id}/edit`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Pencil aria-hidden="true" />
            {d.editButton}
          </Link>
        ) : null}
      </div>

      {query.created ? <Alert variant="success">{t.created}</Alert> : null}
      {query.updated ? <Alert variant="success">{t.updated}</Alert> : null}
      {query.managed ? <Alert variant="success">{t.managed}</Alert> : null}
      {query.artwork_added ? (
        <Alert variant="success">{t.artworkAdded}</Alert>
      ) : null}
      {query.artwork_removed ? (
        <Alert variant="success">{t.artworkRemoved}</Alert>
      ) : null}

      {coverUrl ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--muted)]">
          <img
            decoding="async"
            src={coverUrl}
            alt={exhibition.title}
            className="aspect-[21/9] w-full object-cover"
          />
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={statusBadgeVariant(exhibition.status)}>
            {t.status[exhibition.status]}
          </Badge>
          <Badge variant="outline">
            {universityName ?? t.globalScope}
          </Badge>
          <Badge variant="secondary">
            {formatNumber(exhibition.artworkCount, locale)} {t.artworksCount}
          </Badge>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {exhibition.title}
        </h1>
        <p className="max-w-3xl whitespace-pre-line leading-8 text-[var(--muted-foreground)]">
          {exhibition.description}
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-[var(--muted-foreground)]">
          {exhibition.startsAt ? (
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden="true" />
              {t.startsAt}:{" "}
              {formatDate(exhibition.startsAt, locale, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          ) : null}
          {exhibition.endsAt ? (
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden="true" />
              {t.endsAt}:{" "}
              {formatDate(exhibition.endsAt, locale, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
          ) : null}
        </div>
      </div>

      {exhibition.curatorNote ? (
        <Card>
          <CardContent className="space-y-2 px-5 py-5">
            <h2 className="font-semibold">{d.curatorNoteTitle}</h2>
            <p className="whitespace-pre-line text-sm leading-7 text-[var(--muted-foreground)]">
              {exhibition.curatorNote}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {exhibition.isManager ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{d.manageTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <ExhibitionManagePanel
              locale={locale}
              dict={dict}
              exhibitionId={exhibition.id}
              status={exhibition.status}
            />
            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              <div>
                <h3 className="font-semibold">{d.addTitle}</h3>
                <p className="text-sm text-[var(--muted-foreground)]">
                  {d.addBody}
                </p>
              </div>
              <form
                method="get"
                className="flex flex-wrap items-end gap-2"
                action={`/${locale}/exhibitions/${exhibition.id}`}
              >
                <div className="min-w-[12rem] flex-1">
                  <Field
                    label={d.searchLabel}
                    htmlFor="exhibition-artwork-search"
                  >
                    <Input
                      id="exhibition-artwork-search"
                      name="artworkQ"
                      defaultValue={artworkQuery}
                      placeholder={d.searchPlaceholder}
                      maxLength={120}
                    />
                  </Field>
                </div>
                <button
                  type="submit"
                  className={buttonVariants({ variant: "outline" })}
                >
                  <Search aria-hidden="true" />
                  {d.searchButton}
                </button>
              </form>
              <AddExhibitionArtworkForm
                locale={locale}
                dict={dict}
                exhibitionId={exhibition.id}
                candidates={candidates}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
          <Images className="size-5 text-[var(--primary)]" aria-hidden="true" />
          {d.artworksTitle}
        </h2>
        {artworks.length === 0 ? (
          <Card>
            <CardContent className="px-6 py-10 text-center text-sm text-[var(--muted-foreground)]">
              {d.artworksEmpty}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {artworks.map((artwork) => {
              const artworkUrl = artwork.coverPath
                ? (signedUrls[artwork.coverPath] ?? null)
                : null;
              const categoryName =
                locale === "ar"
                  ? artwork.categoryNameAr
                  : artwork.categoryNameEn;
              return (
                <Card key={artwork.id} className="overflow-hidden">
                  <Link
                    href={`/${locale}/artworks/${artwork.artworkId}`}
                    className="block aspect-[4/3] overflow-hidden bg-[var(--muted)]"
                  >
                    {artworkUrl ? (
                      <img
                        decoding="async"
                        src={artworkUrl}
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
                  <CardContent className="space-y-3 px-4 py-4">
                    <div>
                      <Link
                        href={`/${locale}/artworks/${artwork.artworkId}`}
                        className="font-semibold leading-snug hover:underline"
                      >
                        {artwork.title}
                      </Link>
                      <div className="mt-2 flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                        <Avatar
                          name={artwork.author.displayName}
                          src={artwork.author.avatarUrl}
                          size="sm"
                        />
                        <Link
                          href={`/${locale}/u/${artwork.author.username}`}
                          className="hover:underline"
                        >
                          {artwork.author.displayName}
                        </Link>
                      </div>
                      {categoryName ? (
                        <Badge variant="secondary" className="mt-2">
                          {categoryName}
                        </Badge>
                      ) : null}
                    </div>
                    {exhibition.isManager ? (
                      <RemoveExhibitionArtworkButton
                        locale={locale}
                        dict={dict}
                        exhibitionId={exhibition.id}
                        artworkId={artwork.artworkId}
                        artworkTitle={artwork.title}
                      />
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
