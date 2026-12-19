import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Quote, Sparkles } from "lucide-react";
import { isLocale, localeDirection, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { BrandMark } from "@/components/brand";

export default async function AuthLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  if (!isLocale(rawLocale)) notFound();
  const locale: Locale = rawLocale;
  const dict = await getDictionary(locale);

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[0.92fr_1.08fr] lg:py-16">
      <aside
        dir={localeDirection[locale]}
        className="relative hidden overflow-hidden rounded-[2rem] bg-[var(--foreground)] p-10 text-[var(--background)] shadow-soft lg:flex lg:flex-col lg:justify-between"
      >
        <div
          className="pointer-events-none absolute -end-24 -top-24 size-80 rounded-full bg-[var(--art-1)] opacity-35 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -start-20 size-72 rounded-full bg-[var(--art-2)] opacity-25 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative">
          <div className="flex items-center gap-3">
            <BrandMark size={44} />
            <div>
              <p className="font-display text-2xl font-bold leading-none">
                {dict.brand.name}
              </p>
              <p className="mt-1 text-[0.62rem] font-semibold uppercase tracking-[0.24em] opacity-60">
                {dict.brand.latin}
              </p>
            </div>
          </div>
        </div>

        <div className="relative space-y-5 py-12">
          <Sparkles className="size-7 text-[var(--art-2)]" aria-hidden="true" />
          <h2 className="text-balance font-display text-4xl font-bold leading-tight">
            {dict.auth.asideTitle}
          </h2>
          <p className="max-w-sm leading-8 opacity-70">{dict.auth.asideBody}</p>
        </div>

        <figure className="relative rounded-2xl border border-[var(--background)]/15 bg-[var(--background)]/10 p-5 backdrop-blur-sm">
          <Quote className="mb-2 size-5 opacity-60" aria-hidden="true" />
          <blockquote className="text-sm leading-7 opacity-85">
            {dict.auth.asideQuote}
          </blockquote>
        </figure>
      </aside>

      <div className="flex items-center justify-center">
        <div className="w-full max-w-xl">{children}</div>
      </div>
    </div>
  );
}
