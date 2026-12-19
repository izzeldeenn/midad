import type { MetadataRoute } from "next";
import { locales } from "@/lib/i18n/config";
import { getSiteUrl } from "@/lib/supabase/config";

const PUBLIC_PATHS: Array<{
  path: string;
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  priority: number;
}> = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/feed", changeFrequency: "daily", priority: 0.9 },
  { path: "/search", changeFrequency: "weekly", priority: 0.6 },
  { path: "/challenges", changeFrequency: "weekly", priority: 0.5 },
  { path: "/exhibitions", changeFrequency: "weekly", priority: 0.5 },
  { path: "/ambassadors", changeFrequency: "monthly", priority: 0.4 },
  { path: "/learning", changeFrequency: "weekly", priority: 0.5 },
  { path: "/marketplace", changeFrequency: "weekly", priority: 0.4 },
  { path: "/collaboration", changeFrequency: "weekly", priority: 0.4 },
  { path: "/events", changeFrequency: "weekly", priority: 0.4 },
  { path: "/games", changeFrequency: "weekly", priority: 0.4 },
  { path: "/privacy", changeFrequency: "monthly", priority: 0.4 },
  { path: "/terms", changeFrequency: "monthly", priority: 0.4 },
  { path: "/copyright", changeFrequency: "monthly", priority: 0.4 },
  { path: "/safety", changeFrequency: "monthly", priority: 0.4 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  return locales.flatMap((locale) =>
    PUBLIC_PATHS.map((entry) => ({
      url: `${siteUrl}/${locale}${entry.path}`,
      lastModified,
      changeFrequency: entry.changeFrequency,
      priority: entry.priority,
      alternates: {
        languages: {
          ar: `${siteUrl}/ar${entry.path}`,
          en: `${siteUrl}/en${entry.path}`,
        },
      },
    })),
  );
}
