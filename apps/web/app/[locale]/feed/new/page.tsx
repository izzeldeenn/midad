import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import type { PrivacyLevel } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { getArtworkCategories } from "@/lib/artworks";
import { PostForm, type PostArtworkOption } from "@/components/community/post-form";

export default async function NewPostPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;

  const [dict, session] = await Promise.all([
    getDictionary(locale),
    getSession(),
  ]);

  if (!session.configured || !session.supabase) return null;
  if (!session.user || !session.profile) {
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/feed/new`)}`,
    );
  }

  const [categories, artworksRes] = await Promise.all([
    getArtworkCategories(session.supabase),
    session.supabase
      .from("artworks")
      .select("id, title, visibility")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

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
          href={`/${locale}/feed`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
          {t.post.backToFeed}
        </Link>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {t.form.createTitle}
        </h1>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.form.createSubtitle}
        </p>
      </div>

      <PostForm
        locale={locale}
        dict={dict}
        categories={categories}
        artworks={artworks}
        mode="create"
      />
    </div>
  );
}
