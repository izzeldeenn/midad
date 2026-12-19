"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@midad/ui";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const locale = pathname?.startsWith("/en") ? "en" : "ar";
  const dict = locale === "en" ? en : ar;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <div className="mx-auto inline-flex size-16 items-center justify-center rounded-2xl bg-[var(--destructive-soft)] text-[var(--destructive)]">
        <AlertTriangle className="size-8" aria-hidden="true" />
      </div>
      <h1 className="mt-5 font-display text-3xl font-bold">
        {dict.errorPage.title}
      </h1>
      <p className="mt-3 text-[var(--muted-foreground)]">
        {dict.errorPage.body}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button onClick={() => reset()}>
          <RotateCcw className="size-4" aria-hidden="true" />
          {dict.errorPage.retry}
        </Button>
        <Link
          href={`/${locale}`}
          className={buttonVariants({ variant: "outline" })}
        >
          {dict.errorPage.home}
        </Link>
      </div>
    </div>
  );
}
