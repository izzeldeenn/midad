import Link from "next/link";
import { ArrowLeft, ArrowRight, FileText, Info, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { POLICY_KEYS, type PolicyKey } from "@/lib/policies";

export function PolicyPage({
  locale,
  dict,
  policyKey,
}: {
  locale: Locale;
  dict: Dictionary;
  policyKey: PolicyKey;
}) {
  const policy = dict.policies[policyKey];
  const common = dict.policies.common;
  const Arrow = locale === "ar" ? ArrowLeft : ArrowRight;
  const related = POLICY_KEYS.filter((key) => key !== policyKey);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href={`/${locale}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
      >
        <Arrow className="size-4 rtl:rotate-180" aria-hidden="true" />
        {common.backHome}
      </Link>

      <header className="mt-6 border-b border-[var(--border)] pb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-xs font-semibold text-[var(--muted-foreground)]">
          {policyKey === "safety" ? (
            <ShieldCheck className="size-3.5 text-[var(--primary)]" aria-hidden="true" />
          ) : (
            <FileText className="size-3.5 text-[var(--primary)]" aria-hidden="true" />
          )}
          {dict.footer.policies}
        </div>
        <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">
          {policy.title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--muted-foreground)]">
          {policy.subtitle}
        </p>
        <p className="mt-4 text-xs font-medium uppercase tracking-[0.12em] text-[var(--muted-foreground)]">
          {common.updatedLabel}: {common.updatedDate}
        </p>
      </header>

      <p className="mt-8 text-[15px] leading-8 text-[var(--foreground)]">
        {policy.intro}
      </p>

      <div className="mt-8 space-y-8">
        {policy.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className="font-display text-xl font-bold sm:text-2xl">
              {section.heading}
            </h2>
            {section.body.map((paragraph) => (
              <p
                key={paragraph}
                className="text-[15px] leading-8 text-[var(--muted-foreground)]"
              >
                {paragraph}
              </p>
            ))}
            {section.items.length > 0 ? (
              <ul className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 ps-8 text-sm leading-7 text-[var(--foreground)] sm:p-5 sm:ps-9">
                {section.items.map((item) => (
                  <li key={item} className="list-disc marker:text-[var(--primary)]">
                    {item}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      <aside className="mt-10 flex gap-3 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/60 p-4 text-sm leading-7 text-[var(--muted-foreground)]">
        <Info className="mt-1 size-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
        <p>{common.contactNote}</p>
      </aside>

      <nav
        aria-label={common.related}
        className="mt-10 border-t border-[var(--border)] pt-8"
      >
        <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
          {common.related}
        </h2>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {related.map((key) => (
            <Link
              key={key}
              href={`/${locale}/${key}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {dict.policies[key].title}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
