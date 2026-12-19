import { locales, defaultLocale, type Locale } from "@midad/shared";

export { locales, defaultLocale, type Locale };

export function isLocaleFallback(value: string | undefined | null): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
