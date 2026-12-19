import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/supabase/config";

const PRIVATE_PATHS = [
  "admin",
  "settings",
  "onboarding",
  "bookmarks",
  "login",
  "register",
  "forgot-password",
  "reset-password",
];

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/auth/",
          ...PRIVATE_PATHS.flatMap((path) => [
            `/ar/${path}`,
            `/en/${path}`,
          ]),
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
