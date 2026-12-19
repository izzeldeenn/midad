import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Images, ShieldAlert } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import { exhibitionIdSchema } from "@midad/shared";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSession } from "@/lib/session";
import { fetchExhibitionDetail } from "@/lib/exhibitions";
import {
  ExhibitionForm,
  type ExhibitionUniversityOption,
} from "@/components/exhibitions/exhibition-form";
import { SetupNotice } from "@/components/ui/setup-notice";

function toLocalInputValue(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toISOString().slice(0, 16);
}

export default async function EditExhibitionPage({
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

  const t = dict.exhibitions;

  if (!session.user) {
    redirect(
      `/${locale}/login?next=${encodeURIComponent(`/${locale}/exhibitions/${id}/edit`)}`,
    );
  }

  const parsedId = exhibitionIdSchema.safeParse(id);
  const exhibition = parsedId.success
    ? await fetchExhibitionDetail(session.supabase, parsedId.data)
    : null;

  if (!exhibition) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
          <Images className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {t.detail.notFoundTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.detail.notFoundBody}
        </p>
        <Link
          href={`/${locale}/exhibitions`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.backToList}
        </Link>
      </div>
    );
  }

  if (!exhibition.isManager) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--destructive-soft)] text-[var(--destructive)]">
          <ShieldAlert className="size-8" aria-hidden="true" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold">
          {t.notManagerTitle}
        </h1>
        <p className="mt-2 text-[var(--muted-foreground)]">
          {t.notManagerBody}
        </p>
        <Link
          href={`/${locale}/exhibitions/${exhibition.id}`}
          className={`${buttonVariants({ variant: "outline" })} mt-6`}
        >
          {t.backToList}
        </Link>
      </div>
    );
  }

  const universitiesRes = await session.supabase
    .from("universities")
    .select("id, name_ar, name_en")
    .eq("is_active", true)
    .order("name_ar", { ascending: true });

  const allUniversities: ExhibitionUniversityOption[] = (
    (universitiesRes.data ?? []) as Array<{
      id: string;
      name_ar: string;
      name_en: string;
    }>
  ).map((row) => ({ id: row.id, nameAr: row.name_ar, nameEn: row.name_en }));

  const hasGlobalStaff = session.roles.some((role) =>
    ["administrator", "global_moderator"].includes(role.slug),
  );
  const scopedUniversityIds = new Set(
    session.roles
      .filter(
        (role) => role.slug === "university_moderator" && role.universityId,
      )
      .map((role) => role.universityId as string),
  );
  const universities = hasGlobalStaff
    ? allUniversities
    : allUniversities.filter((university) =>
        scopedUniversityIds.has(university.id),
      );

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {t.form.editTitle}
        </h1>
        <p className="text-[var(--muted-foreground)]">{exhibition.title}</p>
      </div>
      <ExhibitionForm
        locale={locale}
        dict={dict}
        universities={universities}
        mode="edit"
        exhibition={{
          id: exhibition.id,
          title: exhibition.title,
          description: exhibition.description,
          curatorNote: exhibition.curatorNote,
          universityId: exhibition.universityId,
          startsAtLocal: toLocalInputValue(exhibition.startsAt),
          endsAtLocal: toLocalInputValue(exhibition.endsAt),
        }}
      />
    </div>
  );
}
