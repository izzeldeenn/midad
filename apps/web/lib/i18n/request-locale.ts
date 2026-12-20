import "server-only";
import { headers } from "next/headers";
import { defaultLocale, isLocale, type Locale } from "./config";

/**
 * Resolves the active locale from the request headers set by `proxy.ts`.
 * Route-level `loading.tsx` files do not receive `params`, so this is how
 * their skeleton copy (e.g. the screen-reader "loading" announcement)
 * stays localized.
 */
export async function getRequestLocale(): Promise<Locale> {
  const headerList = await headers();
  const locale = headerList.get("x-locale");
  return isLocale(locale) ? locale : defaultLocale;
}
