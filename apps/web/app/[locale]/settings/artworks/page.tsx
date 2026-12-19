import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Eye,
  ExternalLink,
  Image as ImageIcon,
  Pencil,
  Plus,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  buttonVariants,
} from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { ARTWORK_LIST_SELECT, mapArtworkRow } from "@/lib/artworks";
import { getSignedMediaUrls } from "@/lib/storage";
import { DeleteArtworkButton } from "@/components/artworks/delete-artwork-button";

export default async function ArtworksSettingsPage({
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

  if (!session.configured || !session.supabase) return null;
  if (!session.user) {
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/settings/artworks`)}`,
    );
  }
  if (!session.profile) return null;

  const { data, error } = await session.supabase
    .from("artworks")
    .select(ARTWORK_LIST_SELECT)
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false });

  const items = (Array.isArray(data) ? data : []).map(mapArtworkRow);
  const coverPaths = items
    .map((item) => item.media[0]?.storage_path)
    .filter((path): path is string => Boolean(path));
  const signedUrls = await getSignedMediaUrls(session.supabase, coverPaths);

  const t = dict.artworks.management;
  const visibility = dict.artworks.visibility;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">{t.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--muted-foreground)]">
            {t.subtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/${locale}/u/${session.profile.username}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <ExternalLink aria-hidden="true" />
            {t.openPortfolio}
          </Link>
          <Link
            href={`/${locale}/settings/artworks/new`}
            className={buttonVariants({ size: "sm" })}
          >
            <Plus aria-hidden="true" />
            {t.newArtwork}
          </Link>
        </div>
      </div>

      {query.created ? <Alert variant="success">{t.created}</Alert> : null}
      {query.deleted ? <Alert variant="success">{t.deleted}</Alert> : null}
      {error ? <Alert variant="destructive">{dict.errors.artwork_save_failed}</Alert> : null}

      {items.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-6 py-14 text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--card)] text-[var(--muted-foreground)] shadow-sm">
            <ImageIcon className="size-7" aria-hidden="true" />
          </span>
          <h3 className="mt-4 font-bold">{t.emptyTitle}</h3>
          <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
            {t.emptyBody}
          </p>
          <Link
            href={`/${locale}/settings/artworks/new`}
            className={`${buttonVariants({ size: "sm" })} mt-5`}
          >
            <Plus aria-hidden="true" />
            {t.newArtwork}
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {items.map((item) => {
            const coverPath = item.media[0]?.storage_path;
            const coverUrl = coverPath ? signedUrls[coverPath] : undefined;
            const categoryName =
              locale === "ar" ? item.category?.name_ar : item.category?.name_en;
            return (
              <Card key={item.id} className="overflow-hidden">
                <div className="relative aspect-[16/10] bg-[var(--muted)]">
                  {coverUrl ? (
                    <img
                      decoding="async"
                      loading="lazy"
                      src={coverUrl}
                      alt={item.title}
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-[var(--muted-foreground)]">
                      <ImageIcon className="size-8" aria-hidden="true" />
                    </div>
                  )}
                  <Badge
                    variant={
                      item.visibility === "public"
                        ? "success"
                        : item.visibility === "unlisted"
                          ? "warning"
                          : "secondary"
                    }
                    className="absolute start-3 top-3"
                  >
                    {visibility[item.visibility]}
                  </Badge>
                </div>
                <CardContent className="space-y-3 p-4">
                  <div>
                    <h3 className="line-clamp-2 font-bold leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {[categoryName, item.year].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.tags.slice(0, 3).map((tag) => (
                      <Badge key={tag} variant="secondary">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    {t.mediaCount}: {item.media.length}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/${locale}/artworks/${item.id}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        <Eye aria-hidden="true" />
                        {t.view}
                      </Link>
                      <Link
                        href={`/${locale}/settings/artworks/${item.id}/edit`}
                        className={buttonVariants({
                          variant: "secondary",
                          size: "sm",
                        })}
                      >
                        <Pencil aria-hidden="true" />
                        {t.edit}
                      </Link>
                    </div>
                    <DeleteArtworkButton
                      locale={locale}
                      artworkId={item.id}
                      dict={dict}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
