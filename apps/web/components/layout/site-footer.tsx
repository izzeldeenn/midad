import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import { BrandMark } from "@/components/brand";

export function SiteFooter({
  locale,
  dict,
}: {
  locale: Locale;
  dict: Dictionary;
}) {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-[var(--border)] bg-[var(--card)]/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-md space-y-4">
          <div className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <span className="font-display text-xl font-bold">
              {dict.brand.name}
              <span className="ms-2 font-sans text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-[var(--muted-foreground)]">
                {dict.brand.latin}
              </span>
            </span>
          </div>
          <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
            {dict.footer.tagline}
          </p>
          <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
            {dict.footer.principle}
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
            {dict.nav.menu}
          </h2>
          <ul className="space-y-2 text-sm">
            <li>
              <Link
                href={`/${locale}`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.home}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/feed`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.feed}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/challenges`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.challenges}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/exhibitions`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.exhibitions}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/ambassadors`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.ambassadors}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/learning`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.learning}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/collaboration`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.collaboration}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/events`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.events}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/games`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.games}
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
            {dict.brand.latin}
          </h2>
          <ul className="space-y-2 text-sm">
            <li>
              <Link
                href={`/${locale}/register`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.register}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/login`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.login}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/marketplace`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.nav.marketplace}
              </Link>
            </li>
          </ul>
          <p className="pt-2 text-xs leading-relaxed text-[var(--muted-foreground)]">
            {dict.footer.license}
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--muted-foreground)]">
            {dict.footer.policies}
          </h2>
          <ul className="space-y-2 text-sm">
            <li>
              <Link
                href={`/${locale}/privacy`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.footer.privacy}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/terms`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.footer.terms}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/copyright`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.footer.copyright}
              </Link>
            </li>
            <li>
              <Link
                href={`/${locale}/safety`}
                className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                {dict.footer.safety}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[var(--border)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-5 text-xs text-[var(--muted-foreground)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © {year} {dict.brand.name} — {dict.brand.latin}. {dict.footer.rights}
          </p>
          <p>{dict.brand.tagline}</p>
        </div>
      </div>
    </footer>
  );
}
