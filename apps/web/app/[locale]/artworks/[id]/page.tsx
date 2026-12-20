import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarDays,
  ImageOff,
  Pencil,
  UserRound,
} from "lucide-react";
import { Alert, buttonVariants } from "@midad/ui";
import { artworkIdSchema, type PrivacyLevel } from "@midad/shared";
import { formatDate, isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { getSignedMediaUrls } from "@/lib/storage";
import {
  fetchArtworkCritiques,
  fetchCritiqueRequest,
} from "@/lib/critique";
import { CritiqueSection } from "@/components/critique/critique-section";
import { Avatar } from "@/components/ui/avatar";
import { CopyLinkButton } from "@/components/ui/copy-link-button";
import { SetupNotice } from "@/components/ui/setup-notice";
import {
  ArtworkViewer,
  type ViewerImage,
} from "@/components/artworks/artwork-viewer";

interface ArtworkDetailRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  year: number | null;
  materials: string | null;
  visibility: PrivacyLevel;
  created_at: string;
  updated_at: string;
  category_id: string;
  category_slug: string;
  category_name_ar: string;
  category_name_en: string;
  author_username: string;
  author_display_name: string;
  author_avatar_url: string | null;
  media: Array<{ id: string; storage_path: string; position: number }> | null;
  tags: string[] | null;
}

async function fetchArtworkRow(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  id: string,
): Promise<ArtworkDetailRow | null> {
  const parsed = artworkIdSchema.safeParse(id);
  if (!parsed.success) return null;
  const { data, error } = await supabase.rpc("get_artwork_detail", {
    p_artwork_id: parsed.data,
  });
  if (error) return null;
  const row = (Array.isArray(data) ? data[0] : data) as
    | ArtworkDetailRow
    | undefined;
  return row ?? null;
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
  if (!supabase) return { title: dict.artworks.detail.seoTitle };

  const row = await fetchArtworkRow(supabase, id);
  if (!row) return { title: dict.artworks.detail.notFoundTitle };

  return {
    title: row.title,
    description: row.description ?? dict.artworks.detail.seoTitle,
    openGraph: { title: row.title, type: "article" },
  };
}

export default async function ArtworkDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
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

  const t = dict.artworks.detail;
  const row = await fetchArtworkRow(session.supabase, id);

  if (!row) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <ImageOff className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">{t.notFoundTitle}</h1>
        <p className="mt-2 text-[var(--muted-foreground)]">{t.notFoundBody}</p>
        <Link
          href={`/${locale}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {dict.common.backHome}
        </Link>
      </div>
    );
  }

  const isOwner = session.user?.id === row.user_id;
  const media = (Array.isArray(row.media) ? row.media : [])
    .slice()
    .sort((a, b) => a.position - b.position);
  const signedUrls = await getSignedMediaUrls(
    session.supabase,
    media.map((item) => item.storage_path),
  );
  const images: ViewerImage[] = media.map((item) => ({
    id: item.id,
    url: signedUrls[item.storage_path] ?? null,
  }));
  const tags = Array.isArray(row.tags) ? row.tags : [];
  const categoryName =
    locale === "ar" ? row.category_name_ar : row.category_name_en;
  const [critiqueRequest, critiques] = await Promise.all([
    fetchCritiqueRequest(session.supabase, row.id),
    fetchArtworkCritiques(session.supabase, row.id),
  ]);

  return (
    <div className="editorial-page mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${locale}/u/${row.author_username}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t.backToProfile}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <CopyLinkButton
            path={`/${locale}/artworks/${row.id}`}
            label={t.share}
            copiedLabel={t.copied}
          />
          {isOwner ? (
            <Link
              href={`/${locale}/settings/artworks/${row.id}/edit`}
              className={buttonVariants({ variant: "secondary", size: "sm" })}
            >
              <Pencil aria-hidden="true" />
              {t.editArtwork}
            </Link>
          ) : null}
        </div>
      </div>

      {row.visibility === "private" ? (
        <Alert variant="warning" className="mb-4">
          {t.privateNotice}
        </Alert>
      ) : null}
      {row.visibility === "unlisted" ? (
        <Alert variant="info" className="mb-4">
          {t.unlistedNotice}
        </Alert>
      ) : null}

      <article className="relative isolate overflow-hidden rounded-[2.25rem] border border-[var(--border)] bg-[var(--card)] shadow-[0_40px_90px_-60px_rgba(20,24,45,0.55)] transition-colors duration-300">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 55% at 15% 10%, var(--accent-soft), transparent 62%), radial-gradient(55% 50% at 90% 95%, var(--ring-soft), transparent 66%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage:
              "radial-gradient(75% 65% at 50% 40%, black, transparent 85%)",
          }}
        />

        <div className="relative grid gap-10 p-5 sm:p-8 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-14 lg:p-12 xl:p-14">
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute inset-x-8 bottom-2 h-16 rounded-[50%] bg-black/35 blur-3xl"
            />
            <div
              className="relative w-full max-w-[620px] rounded-[1.5rem] p-[7px] shadow-[0_40px_80px_-38px_rgba(20,15,5,0.7)] sm:p-[10px]"
              style={{
                background:
                  "linear-gradient(135deg, #eadcb6 0%, #a98a4f 24%, #f7edd0 50%, #8f6f3a 76%, #d9c38c 100%)",
              }}
            >
              <div className="rounded-[1.15rem] bg-[var(--background)] p-3 transition-colors duration-300 sm:p-5">
                <ArtworkViewer
                  images={images}
                  title={row.title}
                  labels={{
                    previous: t.previousImage,
                    next: t.nextImage,
                    imageLabel: t.imageLabel,
                    openImage: t.openImage,
                    closeImage: t.closeImage,
                    zoomIn: t.zoomIn,
                    zoomOut: t.zoomOut,
                    resetZoom: t.resetZoom,
                    zoomHint: t.zoomHint,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-3">
              <span
                aria-hidden="true"
                className="h-px w-10 bg-[var(--new-coral)]"
              />
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--accent-strong)]">
                {categoryName}
              </p>
              {row.visibility !== "public" && !isOwner ? (
                <span className="rounded-full border border-[var(--warning-border)] bg-[var(--warning-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--warning)]">
                  {dict.artworks.visibility[row.visibility]}
                </span>
              ) : null}
            </div>

            <h1 className="mt-5 font-display text-4xl font-medium leading-[1.12] text-[var(--foreground)] sm:text-5xl lg:text-[3.35rem]">
              {row.title}
            </h1>

            <div className="mt-8">
              <p className="flex items-center gap-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
                <span
                  aria-hidden="true"
                  className="h-px w-6 bg-[var(--new-coral)]"
                />
                {t.storyTitle}
              </p>
              <div className="mt-3.5 border-s-2 border-[var(--new-coral)] ps-5 sm:ps-6">
                <p className="whitespace-pre-line text-base leading-9 text-[var(--foreground)] opacity-85 sm:text-[1.05rem]">
                  {row.description || t.noDescription}
                </p>
              </div>
            </div>

            {row.year || row.materials || tags.length > 0 ? (
              <div className="mt-8 border-t border-[var(--border)] pt-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
                  {t.detailsTitle}
                </p>
                <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-5">
                  {row.year ? (
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
                        {t.year}
                      </dt>
                      <dd className="mt-1.5 font-display text-xl text-[var(--foreground)]">
                        {row.year}
                      </dd>
                    </div>
                  ) : null}
                  {row.materials ? (
                    <div className={row.year ? "" : "col-span-2"}>
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
                        {t.materials}
                      </dt>
                      <dd className="mt-1.5 text-sm leading-7 text-[var(--foreground)] opacity-80">
                        {row.materials}
                      </dd>
                    </div>
                  ) : null}
                  {tags.length > 0 ? (
                    <div className="col-span-2">
                      <dt className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
                        {t.tags}
                      </dt>
                      <dd className="mt-2 flex flex-wrap gap-1.5">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-[var(--border)] bg-[var(--muted)] px-2.5 py-1 text-xs text-[var(--foreground)]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            ) : null}
          </div>
        </div>
      </article>

      <section className="relative mt-8 overflow-hidden rounded-[2rem] border border-[var(--border)] bg-[var(--card)] transition-colors duration-300">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(115deg, var(--accent-soft) 0%, transparent 45%, var(--ring-soft) 100%)",
          }}
        />
        <div className="relative flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex items-center gap-4">
            <span className="relative inline-flex shrink-0">
              <span
                aria-hidden="true"
                className="absolute -inset-1 rounded-full bg-[conic-gradient(from_120deg,var(--new-coral),var(--new-violet),var(--new-mint),var(--new-coral))] opacity-70 blur-[2px]"
              />
              <Avatar
                name={row.author_display_name}
                src={row.author_avatar_url}
                size="xl"
                className="relative size-16 border-2 border-[var(--card)] text-xl sm:size-20 sm:text-2xl"
              />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
                {t.artistTitle}
              </p>
              <Link
                href={`/${locale}/u/${row.author_username}`}
                className="mt-1 block truncate font-display text-2xl font-semibold text-[var(--foreground)] transition hover:text-[var(--accent-strong)]"
              >
                {row.author_display_name}
              </Link>
              <p dir="ltr" className="truncate text-sm text-[var(--muted-foreground)]">
                @{row.author_username}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
              <CalendarDays className="size-4" aria-hidden="true" />
              {formatDate(row.created_at, locale, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </span>
            <Link
              href={`/${locale}/u/${row.author_username}`}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--primary)] px-5 py-2.5 text-sm font-medium text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)]"
            >
              <UserRound className="size-4" aria-hidden="true" />
              {t.openPortfolio}
            </Link>
          </div>
        </div>
      </section>

      <div className="mt-8">
        <CritiqueSection
          key={critiqueRequest?.id ?? "no-request"}
          locale={locale}
          dict={dict}
          artworkId={row.id}
          isOwner={isOwner}
          signedIn={Boolean(session.user)}
          viewer={
            session.user && session.profile
              ? {
                  id: session.user.id,
                  username: session.profile.username,
                  displayName: session.profile.display_name,
                  avatarUrl: session.profile.avatar_url,
                }
              : null
          }
          loginNext={`/${locale}/artworks/${row.id}`}
          initialRequest={critiqueRequest}
          initialCritiques={critiques}
        />
      </div>
    </div>
  );
}
