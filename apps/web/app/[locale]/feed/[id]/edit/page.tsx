import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Alert, buttonVariants } from "@midad/ui";
import type { PrivacyLevel } from "@midad/shared";
import { postIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { getArtworkCategories } from "@/lib/artworks";
import { fetchPostDetail, hydratePostViews } from "@/lib/community";
import {
  PostForm,
  type PostArtworkOption,
} from "@/components/community/post-form";

export default async function EditPostPage({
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

  if (!session.configured || !session.supabase) return null;
  if (!session.user) {
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/feed/${postId}/edit`)}`,
    );
  }

  const [categories, rawPost, artworksRes] = await Promise.all([
    getArtworkCategories(session.supabase),
    fetchPostDetail(session.supabase, postId),
    session.supabase
      .from("artworks")
      .select("id, title, visibility")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (!rawPost || rawPost.user_id !== session.user.id) notFound();

  const [post] = await hydratePostViews(
    session.supabase,
    [rawPost],
    session.user.id,
  );

  const artworks: PostArtworkOption[] = Array.isArray(artworksRes.data)
    ? (artworksRes.data as Array<{
        id: string;
        title: string;
        visibility: PrivacyLevel;
      }>)
    : [];

  const t = dict.community;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-2">
        <Link
          href={`/${locale}/feed/${postId}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t.post.backToFeed}
        </Link>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {t.form.editTitle}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.form.editSubtitle}
        </p>
      </div>

      {query.updated ? (
        <Alert variant="success">{t.feed.updated}</Alert>
      ) : null}

      <PostForm
        locale={locale}
        dict={dict}
        categories={categories}
        artworks={artworks}
        mode="edit"
        post={{
          id: rawPost.id,
          body: rawPost.body,
          videoUrl: rawPost.video_url,
          categoryId: rawPost.category_id,
          artworkId: rawPost.artwork_id,
          visibility: rawPost.visibility,
        }}
        existingMedia={(post?.media ?? []).map((item) => ({
          id: item.id,
          url: item.url,
        }))}
      />
    </div>
  );
}
