import Link from "next/link";
import { headers } from "next/headers";
import { Compass } from "lucide-react";
import { buttonVariants } from "@midad/ui";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { isLocale, type Locale } from "@/lib/i18n/config";

export default async function NotFound() {
  const headerList = await headers();
  const cookieHeader = headerList.get("cookie") ?? "";
  const match = cookieHeader.match(/(?:^|;\s*)NEXT_LOCALE=([^;]+)/);
  const locale: Locale = isLocale(match?.[1]) ? match[1] : "ar";
  const dict = await getDictionary(locale);

  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-strong)]">
        <Compass className="size-8" aria-hidden="true" />
      </div>
      <p className="mt-6 font-display text-6xl font-bold text-[var(--border-strong)]">
        404
      </p>
      <h1 className="mt-3 font-display text-3xl font-bold">
        {dict.notFound.title}
      </h1>
      <p className="mt-3 text-[var(--muted-foreground)]">
        {dict.notFound.body}
      </p>
      <Link
        href={`/${locale}`}
        className={`${buttonVariants({ variant: "outline" })} mt-7`}
      >
        {dict.notFound.cta}
      </Link>
    </div>
  );
}
