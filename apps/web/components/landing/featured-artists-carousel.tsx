"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

export interface FeaturedArtist {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export function FeaturedArtistsCarousel({
  locale,
  artists,
}: {
  locale: Locale;
  artists: FeaturedArtist[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scroll(direction: -1 | 1) {
    scrollerRef.current?.scrollBy({
      left: direction * Math.min(scrollerRef.current.clientWidth * 0.75, 480),
      behavior: "smooth",
    });
  }

  const limitedArtists = artists.slice(0, 6);

  return (
    <div className="relative mt-10">
      <div className="absolute inset-x-0 bottom-0 h-px bg-[var(--new-border)]" aria-hidden="true" />

      <div
        ref={scrollerRef}
        className="scrollbar-none flex items-end gap-5 overflow-x-auto scroll-smooth pb-7 pe-5 [touch-action:pan-x] sm:gap-8 sm:pe-12"
      >
        {limitedArtists.map((artist, index) => {
          const featured = index === 0;
          return (
            <Link
              key={artist.id}
              href={`/${locale}/u/${artist.username}`}
              className="group relative shrink-0 snap-start"
              style={{ width: featured ? "min(78vw, 310px)" : "min(58vw, 210px)" }}
            >
              <div
                className={featured
                  ? "relative aspect-[4/5] overflow-hidden rounded-t-[7rem] rounded-b-[1.25rem] border border-[var(--new-border)] bg-[var(--new-violet)]"
                  : "relative aspect-[4/5] overflow-hidden rounded-[50%_50%_1.25rem_1.25rem] border border-[var(--new-border)] bg-[var(--new-coral)]"
                }
              >
                {artist.avatar_url ? (
                  <img
                    src={artist.avatar_url}
                    alt={artist.display_name}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-cover grayscale-[12%] transition duration-500 group-hover:scale-[1.04] group-hover:grayscale-0"
                  />
                ) : (
                  <div className="grid size-full place-items-center bg-[var(--new-ink)]">
                    <span className="new-display text-7xl italic text-[var(--new-paper)]">
                      {artist.display_name.slice(0, 1).toUpperCase()}
                    </span>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-transparent" />
                <span className="new-display absolute start-4 top-4 size-9 rotate-45 border border-white/50 bg-black/15 text-center text-xs leading-9 text-white">
                  <span className="inline-block -rotate-45">0{index + 1}</span>
                </span>

                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <h3 className="new-display line-clamp-2 text-xl leading-tight sm:text-2xl">
                    {artist.display_name}
                  </h3>
                  <p className="mt-2 truncate text-xs opacity-75" dir="ltr">
                    @{artist.username}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between px-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--new-muted)]">
                  MIDĀD Artist
                </span>
                {locale === "ar" ? (
                  <ArrowLeft className="size-4 text-[var(--new-coral)] transition-transform group-hover:translate-x-[-4px]" />
                ) : (
                  <ArrowRight className="size-4 text-[var(--new-coral)] transition-transform group-hover:translate-x-1" />
                )}
              </div>
            </Link>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--new-muted)]">
          <Sparkles className="size-4 text-[var(--new-violet)]" />
          <span>{limitedArtists.length} {locale === "ar" ? "فنانين مختارين" : "featured artists"}</span>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label={locale === "ar" ? "السابق" : "Previous"}
            onClick={() => scroll(-1)}
            className="inline-flex size-11 items-center justify-center rounded-full border border-[var(--new-border)] text-[var(--new-ink)] hover:bg-[var(--new-ink)] hover:text-[var(--new-paper)]"
          >
            {locale === "ar" ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
          </button>
          <button
            type="button"
            aria-label={locale === "ar" ? "التالي" : "Next"}
            onClick={() => scroll(1)}
            className="inline-flex size-11 items-center justify-center rounded-full border border-[var(--new-border)] text-[var(--new-ink)] hover:bg-[var(--new-ink)] hover:text-[var(--new-paper)]"
          >
            {locale === "ar" ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
