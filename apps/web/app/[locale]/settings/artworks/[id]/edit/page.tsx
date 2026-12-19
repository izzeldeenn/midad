import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Alert, buttonVariants } from "@midad/ui";
import { artworkIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import {
  ARTWORK_LIST_SELECT,
  getArtworkCategories,
  mapArtworkRow,
} from "@/lib/artworks";
import { getSignedMediaUrls } from "@/lib/storage";
import { ArtworkForm } from "@/components/artworks/artwork-form";

export default async function EditArtworkPage({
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

  const parsedId = artworkIdSchema.safeParse(rawId);
  if (!parsedId.success) notFound();
  const artworkId = parsedId.data;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);

  if (!session.configured || !session.supabase) return null;
  if (!session.user) {
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/settings/artworks/${artworkId}/edit`)}`,
    );
  }

  const [categories, artworkRes] = await Promise.all([
    getArtworkCategories(session.supabase),
    session.supabase
      .from("artworks")
      .select(ARTWORK_LIST_SELECT)
      .eq("id", artworkId)
      .eq("user_id", session.user.id)
      .maybeSingle(),
  ]);

  if (artworkRes.error || !artworkRes.data) notFound();

  const artwork = mapArtworkRow(artworkRes.data);
  const paths = artwork.media.map((item) => item.storage_path);
  const signedUrls = await getSignedMediaUrls(session.supabase, paths);
  const t = dict.artworks.management;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href={`/${locale}/settings/artworks`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t.backToList}
        </Link>
        <h2 className="text-xl font-bold">{t.editTitle}</h2>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.editSubtitle}
        </p>
      </div>

      {query.updated ? <Alert variant="success">{t.updated}</Alert> : null}

      <ArtworkForm
        locale={locale}
        dict={dict}
        categories={categories}
        mode="edit"
        artwork={{
          id: artwork.id,
          title: artwork.title,
          description: artwork.description,
          categoryId: artwork.category?.id ?? null,
          year: artwork.year,
          materials: artwork.materials,
          visibility: artwork.visibility,
          tags: artwork.tags,
        }}
        existingMedia={artwork.media.map((item) => ({
          id: item.id,
          url: signedUrls[item.storage_path] ?? null,
        }))}
      />
    </div>
  );
}
