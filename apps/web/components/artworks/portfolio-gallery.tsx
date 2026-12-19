"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Image as ImageIcon, Plus, Search, X } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  Input,
  Button,
  buttonVariants,
} from "@midad/ui";
import type { PrivacyLevel } from "@midad/shared";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";

export interface PortfolioArtwork {
  id: string;
  title: string;
  description: string | null;
  year: number | null;
  materials: string | null;
  visibility: PrivacyLevel;
  categorySlug: string | null;
  categoryNameAr: string | null;
  categoryNameEn: string | null;
  tags: string[];
  coverUrl: string | null;
  created_at: string;
}

export function PortfolioGallery({
  locale,
  dict,
  items,
  isOwner,
}: {
  locale: Locale;
  dict: Dictionary;
  items: PortfolioArtwork[];
  isOwner: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const t = dict.artworks.gallery;
  const visibilityLabels = dict.artworks.visibility;

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      if (!item.categorySlug) continue;
      if (!map.has(item.categorySlug)) {
        map.set(
          item.categorySlug,
          locale === "ar"
            ? (item.categoryNameAr ?? item.categorySlug)
            : (item.categoryNameEn ?? item.categorySlug),
        );
      }
    }
    return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }));
  }, [items, locale]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== "all" && item.categorySlug !== category) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.description ?? "",
        item.materials ?? "",
        ...item.tags,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, query, category]);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-6 py-12 text-center">
        <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-[var(--card)] text-[var(--muted-foreground)] shadow-sm">
          <ImageIcon className="size-7" aria-hidden="true" />
        </span>
        <h3 className="mt-4 font-bold">
          {isOwner ? t.emptyOwner : dict.profile.portfolioEmptyTitle}
        </h3>
        <p className="mt-1.5 max-w-sm text-sm leading-7 text-[var(--muted-foreground)]">
          {isOwner ? t.emptyOwner : dict.profile.portfolioEmptyBody}
        </p>
        {isOwner ? (
          <Link
            href={`/${locale}/settings/artworks/new`}
            className={`${buttonVariants({ size: "sm" })} mt-5`}
          >
            <Plus aria-hidden="true" />
            {dict.profile.portfolioOwnCta}
          </Link>
        ) : null}
      </div>
    );
  }

  const hasActiveFilters = query.trim().length > 0 || category !== "all";

  return (
    <div className="space-y-5">
      <div className="space-y-3" aria-label={t.filtersLabel}>
        <div className="relative">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-foreground)]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchLabel}
            className="ps-9"
          />
        </div>
        {categories.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                category === "all"
                  ? "border-[var(--primary)] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                  : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
              }`}
            >
              {t.allCategories}
            </button>
            {categories.map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => setCategory(item.slug)}
                aria-pressed={category === item.slug}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  category === item.slug
                    ? "border-[var(--primary)] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                    : "border-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--muted)]/30 px-6 py-10 text-center">
          <p className="text-sm text-[var(--muted-foreground)]">{t.noResults}</p>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
            >
              <X aria-hidden="true" />
              {t.reset}
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const categoryName =
              locale === "ar"
                ? item.categoryNameAr
                : item.categoryNameEn;
            return (
              <Link
                key={item.id}
                href={`/${locale}/artworks/${item.id}`}
                className="group block focus:outline-none"
              >
                <Card className="h-full overflow-hidden transition-shadow group-hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-[var(--ring)]">
                  <div className="relative aspect-[4/3] overflow-hidden bg-[var(--muted)]">
                    {item.coverUrl ? (
                      <img
                        decoding="async"
                        src={item.coverUrl}
                        alt={item.title}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-[var(--muted-foreground)]">
                        <ImageIcon className="size-8" aria-hidden="true" />
                      </div>
                    )}
                    {isOwner && item.visibility !== "public" ? (
                      <Badge
                        variant="warning"
                        className="absolute start-3 top-3"
                      >
                        {visibilityLabels[item.visibility]}
                      </Badge>
                    ) : null}
                  </div>
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-2 font-bold leading-snug">
                        {item.title}
                      </h3>
                      {item.year ? (
                        <span className="shrink-0 text-xs text-[var(--muted-foreground)]">
                          {item.year}
                        </span>
                      ) : null}
                    </div>
                    {categoryName ? (
                      <p className="text-xs font-medium text-[var(--accent-strong)]">
                        {categoryName}
                      </p>
                    ) : null}
                    {item.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.tags.slice(0, 4).map((tag) => (
                          <Badge key={tag} variant="secondary">
                            #{tag}
                          </Badge>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
