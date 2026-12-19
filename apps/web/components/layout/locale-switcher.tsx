"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import { switchLocalePath, localeLabels, type Locale } from "@/lib/i18n/config";

export function LocaleSwitcher({
  locale,
  label,
}: {
  locale: Locale;
  label: string;
}) {
  const pathname = usePathname();
  const target: Locale = locale === "ar" ? "en" : "ar";

  return (
    <Link
      href={switchLocalePath(pathname, target)}
      onClick={() => {
        document.cookie = `NEXT_LOCALE=${target}; path=/; max-age=31536000; samesite=lax`;
      }}
      aria-label={`${label}: ${localeLabels[target]}`}
      title={localeLabels[target]}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
    >
      <Globe className="size-3.5" aria-hidden="true" />
      <span>{target === "ar" ? "العربية" : "EN"}</span>
    </Link>
  );
}
