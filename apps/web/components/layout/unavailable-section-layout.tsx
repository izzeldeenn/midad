import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { buttonVariants, cn } from "@midad/ui";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { Dictionary } from "@/lib/i18n/types";

function UnavailableSection({
  locale,
  dict,
  sectionLabel,
}: {
  locale: Locale;
  dict: Dictionary;
  sectionLabel: string;
}) {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
      <div className="inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--muted)] text-[var(--muted-foreground)]">
        <Construction className="size-8" aria-hidden="true" />
      </div>
      <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
        {dict.unavailable.eyebrow}
      </p>
      <h1 className="mt-3 font-display text-4xl font-bold text-[var(--foreground)]">
        {dict.unavailable.title}
      </h1>
      <p className="mt-3 text-sm text-[var(--muted-foreground)]">
        {dict.unavailable.sectionLabel}: {sectionLabel}
      </p>
      <p className="mt-6 max-w-xl text-base leading-8 text-[var(--muted-foreground)]">
        {dict.unavailable.body}
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href={`/${locale}`}
          className={cn(buttonVariants(), "gap-2")}
        >
          {dict.common.backHome}
        </Link>
        <Link
          href={`/${locale}/feed`}
          className={cn(buttonVariants({ variant: "outline" }), "gap-2")}
        >
          {dict.nav.feed}
        </Link>
      </div>
    </section>
  );
}

export function createUnavailableSectionLayout(section: keyof Dictionary["nav"]) {
  return async function UnavailableSectionLayout({
    children,
    params,
  }: {
    children: ReactNode;
    params: Promise<{ locale: string }>;
  }) {
    // Keep the layout signature, but never render the disabled section's pages.
    void children;

    const { locale: rawLocale } = await params;
    if (!isLocale(rawLocale)) notFound();
    const locale: Locale = rawLocale;
    const dict = await getDictionary(locale);

    return (
      <UnavailableSection
        locale={locale}
        dict={dict}
        sectionLabel={dict.nav[section]}
      />
    );
  };
}
