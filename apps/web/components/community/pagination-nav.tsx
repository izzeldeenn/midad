import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants, cn } from "@midad/ui";
import { formatNumber, type Locale } from "@/lib/i18n/config";

export function PaginationNav({
  basePath,
  params,
  page,
  totalPages,
  locale,
  labels,
}: {
  basePath: string;
  params?: Record<string, string | undefined>;
  page: number;
  totalPages: number;
  locale: Locale;
  labels: {
    nav: string;
    previous: string;
    next: string;
    pageInfo: string;
  };
}) {
  if (totalPages <= 1) return null;

  function hrefFor(target: number) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value && key !== "page") search.set(key, value);
    }
    if (target > 1) search.set("page", String(target));
    const qs = search.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const pageInfo = labels.pageInfo
    .replace("{page}", formatNumber(page, locale))
    .replace("{total}", formatNumber(totalPages, locale));

  return (
    <nav
      aria-label={labels.nav}
      className="flex flex-wrap items-center justify-center gap-3 pt-2"
    >
      {page > 1 ? (
        <Link
          href={hrefFor(page - 1)}
          rel="prev"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
          {labels.previous}
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "pointer-events-none opacity-50",
          )}
        >
          <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
          {labels.previous}
        </span>
      )}

      <span className="text-xs font-medium text-[var(--muted-foreground)]">
        {pageInfo}
      </span>

      {page < totalPages ? (
        <Link
          href={hrefFor(page + 1)}
          rel="next"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {labels.next}
          <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "pointer-events-none opacity-50",
          )}
        >
          {labels.next}
          <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
        </span>
      )}
    </nav>
  );
}
