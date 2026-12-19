import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Alert, buttonVariants } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { getArtworkCategories } from "@/lib/artworks";
import { ArtworkForm } from "@/components/artworks/artwork-form";

export default async function NewArtworkPage({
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
  if (!session.user) {
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/settings/artworks/new`)}`,
    );
  }

  const categories = await getArtworkCategories(session.supabase);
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
        <h2 className="text-xl font-bold">{t.newArtwork}</h2>
        <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
          {t.newArtworkSubtitle}
        </p>
      </div>

      {categories.length === 0 ? (
        <Alert variant="warning">{dict.artworks.form.noCategories}</Alert>
      ) : null}

      <ArtworkForm
        locale={locale}
        dict={dict}
        categories={categories}
        mode="create"
      />
    </div>
  );
}
