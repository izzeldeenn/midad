import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";

export const POLICY_KEYS = ["privacy", "terms", "copyright", "safety"] as const;
export type PolicyKey = (typeof POLICY_KEYS)[number];

export function getPolicyMetadata(
  locale: Locale,
  dict: Dictionary,
  key: PolicyKey,
): Metadata {
  const policy = dict.policies[key];
  const path = `/${locale}/${key}`;

  return {
    title: policy.title,
    description: policy.subtitle,
    alternates: {
      canonical: path,
      languages: {
        ar: `/ar/${key}`,
        en: `/en/${key}`,
      },
    },
    openGraph: {
      type: "article",
      title: policy.title,
      description: policy.subtitle,
      locale: locale === "ar" ? "ar_EG" : "en_US",
    },
  };
}
