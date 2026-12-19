import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  ArrowLeft,
  CalendarDays,
  ImageOff,
  Palette,
  Pencil,
  Tag,
  UserRound,
  Wrench,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  buttonVariants,
} from "@midad/ui";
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
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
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

      <div className="grid gap-6 lg:grid-cols-[1fr_300px] lg:items-start">
        <div className="space-y-6">
          <ArtworkViewer
            images={images}
            title={row.title}
            labels={{
              previous: t.previousImage,
              next: t.nextImage,
              imageLabel: t.imageLabel,
            }}
          />

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  {row.title}
                </h1>
                {row.visibility !== "public" && !isOwner ? (
                  <Badge variant="warning">
                    {dict.artworks.visibility[row.visibility]}
                  </Badge>
                ) : null}
              </div>
              <p className="text-sm text-[var(--muted-foreground)]">
                {t.by}{" "}
                <Link
                  href={`/${locale}/u/${row.author_username}`}
                  className="font-medium text-[var(--accent-strong)] hover:underline"
                >
                  {row.author_display_name}
                </Link>{" "}
                · @{row.author_username}
              </p>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-8 text-[var(--muted-foreground)]">
                {row.description || t.noDescription}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 text-sm">
                <Palette
                  className="mt-0.5 size-4 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {t.category}
                  </p>
                  <p className="font-medium">{categoryName}</p>
                </div>
              </div>
              {row.year ? (
                <div className="flex items-start gap-2.5 text-sm">
                  <CalendarDays
                    className="mt-0.5 size-4 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {t.year}
                    </p>
                    <p className="font-medium">{row.year}</p>
                  </div>
                </div>
              ) : null}
              {row.materials ? (
                <div className="flex items-start gap-2.5 text-sm sm:col-span-2">
                  <Wrench
                    className="mt-0.5 size-4 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {t.materials}
                    </p>
                    <p className="font-medium">{row.materials}</p>
                  </div>
                </div>
              ) : null}
              {tags.length > 0 ? (
                <div className="flex items-start gap-2.5 text-sm sm:col-span-2">
                  <Tag
                    className="mt-0.5 size-4 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {t.tags}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <Badge key={tag} variant="secondary">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardContent className="flex flex-col items-center p-6 text-center">
              <Avatar
                name={row.author_display_name}
                src={row.author_avatar_url}
                size="xl"
              />
              <Link
                href={`/${locale}/u/${row.author_username}`}
                className="mt-4 font-bold hover:underline"
              >
                {row.author_display_name}
              </Link>
              <p
                dir="ltr"
                className="mt-1 text-sm text-[var(--muted-foreground)]"
              >
                @{row.author_username}
              </p>
              <Link
                href={`/${locale}/u/${row.author_username}`}
                className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-4 w-full`}
              >
                <UserRound aria-hidden="true" />
                {t.openPortfolio}
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center gap-2 px-5 py-4 text-xs text-[var(--muted-foreground)]">
              <CalendarDays className="size-4" aria-hidden="true" />
              {formatDate(row.created_at, locale, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </CardContent>
          </Card>
        </aside>
      </div>

      <div className="mt-6">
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
