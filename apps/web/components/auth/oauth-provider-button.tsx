"use client";

import type { ReactNode } from "react";
import { Button } from "@midad/ui";
import { oauthSignInAction } from "@/modules/auth/actions";

const PROVIDER_ICONS: Record<"google" | "x" | "facebook", ReactNode> = {
  google: (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21.35 12.21c0-.71-.06-1.24-.19-1.78H12v3.38h5.37a4.59 4.59 0 0 1-1.99 3.02l-.02.11 2.89 2.24.2.02c1.84-1.7 2.9-4.21 2.9-6.99Z"
      />
      <path
        fill="#34A853"
        d="M12 21.73c2.63 0 4.83-.86 6.44-2.36l-3.07-2.37c-.82.55-1.92.94-3.37.94a5.84 5.84 0 0 1-5.52-4.04l-.11.01-3 2.32-.04.11A9.73 9.73 0 0 0 12 21.73Z"
      />
      <path
        fill="#FBBC05"
        d="M6.48 13.9A5.99 5.99 0 0 1 6.16 12c0-.66.12-1.31.31-1.9v-.13l-3.04-2.36-.1.05A9.72 9.72 0 0 0 2.27 12c0 1.55.37 3.02 1.06 4.34l3.15-2.44Z"
      />
      <path
        fill="#EA4335"
        d="M12 6.06c1.83 0 3.06.79 3.76 1.45l2.74-2.68A9.25 9.25 0 0 0 12 2.27a9.73 9.73 0 0 0-8.67 5.34l3.14 2.44A5.86 5.86 0 0 1 12 6.06Z"
      />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  facebook: (
    <svg viewBox="0 0 24 24" className="size-4" fill="#1877F2" aria-hidden="true">
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.412c0-3.026 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971H15.83c-1.491 0-1.956.93-1.956 1.886v2.265h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
    </svg>
  ),
};

/**
 * Standalone OAuth form. It must never be rendered inside another <form>
 * element, because nested forms are invalid HTML and break hydration.
 */
export function OAuthProviderButton({
  provider,
  locale,
  nextPath,
  label,
}: {
  provider: "google" | "x" | "facebook";
  locale: string;
  nextPath: string;
  label: string;
}) {
  return (
    <form action={oauthSignInAction}>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="provider" value={provider} />
      <input type="hidden" name="next" value={nextPath} />
      <Button type="submit" variant="outline" size="lg" className="w-full">
        {PROVIDER_ICONS[provider]}
        {label}
      </Button>
    </form>
  );
}
