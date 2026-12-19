import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Clock } from "lucide-react";
import { Badge, buttonVariants } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";

export type ModuleKey = "feed" | "challenges" | "learning" | "marketplace";

export function ModulePreview({
  locale,
  dict,
  moduleKey,
}: {
  locale: Locale;
  dict: Dictionary;
  moduleKey: ModuleKey;
}) {
  const coming = dict.coming;
  const moduleInfo = coming[moduleKey];
  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:py-24">
      <div className="relative overflow-hidden rounded-[2rem] border border-[var(--border)] bg-[var(--card)] p-8 shadow-soft sm:p-12">
        <div
          className="absolute -end-20 -top-20 size-64 rounded-full bg-[var(--art-2)] opacity-15 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{coming.eyebrow}</Badge>
            <Badge>
              <Clock className="size-3" aria-hidden="true" />
              {coming.phaseLabel}: {moduleInfo.phase}
            </Badge>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {moduleInfo.title}
            </h1>
            <p className="max-w-2xl text-base leading-8 text-[var(--muted-foreground)]">
              {moduleInfo.body}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/40 p-6">
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
              {coming.featuresTitle}
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {moduleInfo.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5 text-sm leading-6">
                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
                    <Check className="size-3" aria-hidden="true" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-sm leading-7 text-[var(--muted-foreground)]">
            {coming.body}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href={`/${locale}`}
              className={buttonVariants({ variant: "outline" })}
            >
              <BackIcon className="size-4" aria-hidden="true" />
              {coming.backHome}
            </Link>
            <Link
              href={`/${locale}/register`}
              className={buttonVariants()}
            >
              {dict.nav.register}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
