import type { Locale } from "@/lib/i18n/config";

export function localizedName(
  row: { name_ar: string; name_en: string } | null | undefined,
  locale: Locale,
): string {
  if (!row) return "";
  return locale === "ar" ? row.name_ar : row.name_en;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "؟";
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? parts[1]?.[0] ?? "" : "";
  return (first + second).toUpperCase();
}

export function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}
