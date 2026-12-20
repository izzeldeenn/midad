import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Image as ImageIcon } from "lucide-react";
import { cn } from "@midad/ui";

const RATIOS = [
  "aspect-[4/5]",
  "aspect-[5/4]",
  "aspect-square",
  "aspect-[3/4]",
  "aspect-[4/3]",
  "aspect-[5/7]",
] as const;

export interface ArtworkTileProps {
  href: string;
  title: string;
  coverUrl: string | null;
  authorName?: string | null;
  categoryName?: string | null;
  meta?: string | null;
  tags?: string[];
  badge?: ReactNode;
  index?: number;
  className?: string;
}

/**
 * Editorial, borderless artwork tile: the image is the card, with a dark
 * scrim and the caption layered directly on top. Secondary details reveal
 * on hover/focus while the primary title stays readable on touch devices.
 */
export function ArtworkTile({
  href,
  title,
  coverUrl,
  authorName,
  categoryName,
  meta,
  tags,
  badge,
  index = 0,
  className,
}: ArtworkTileProps) {
  const ratio = RATIOS[Math.abs(index) % RATIOS.length];
  const hasTags = Boolean(tags && tags.length > 0);

  return (
    <Link
      href={href}
      className={cn(
        "group relative isolate block overflow-hidden rounded-[1.6rem] bg-[#141826] outline-none",
        "shadow-[0_18px_45px_-30px_rgba(15,18,28,0.65)] transition duration-500 ease-out",
        "hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(15,18,28,0.75)]",
        "focus-visible:-translate-y-1 focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]",
        ratio,
        className,
      )}
    >
      {coverUrl ? (
        <img
          decoding="async"
          src={coverUrl}
          alt={title}
          loading="lazy"
          className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06] group-focus-visible:scale-[1.06]"
        />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center bg-[linear-gradient(135deg,#232841_0%,#4a3d7a_52%,#171a2a_100%)] text-white/45">
          <ImageIcon className="size-10" strokeWidth={1.2} aria-hidden="true" />
        </span>
      )}

      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/5 opacity-90 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
        style={{
          background:
            "radial-gradient(75% 55% at 50% 100%, var(--ring-soft), transparent 72%)",
        }}
      />

      {badge ? (
        <div className="absolute start-5 top-5 z-10">{badge}</div>
      ) : null}

      <span
        aria-hidden="true"
        className="pointer-events-none absolute end-5 top-5 flex size-10 translate-y-2 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white opacity-0 backdrop-blur-md transition duration-500 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
      >
        <ArrowUpRight className="size-4 rtl:-scale-x-100" />
      </span>

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-1.5 p-5 text-white sm:p-6">
        {categoryName ? (
          <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-0.5 text-[10px] font-semibold text-white/85 backdrop-blur-sm">
            {categoryName}
          </span>
        ) : null}
        <h3 className="font-display text-lg font-semibold leading-snug tracking-tight text-white sm:text-xl">
          {title}
        </h3>
        {authorName || meta ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs leading-5 text-white/75">
            {authorName ? (
              <span className="font-medium text-white/90">{authorName}</span>
            ) : null}
            {authorName && meta ? (
              <span
                aria-hidden="true"
                className="inline-block size-1 rounded-full bg-white/50"
              />
            ) : null}
            {meta ? <span>{meta}</span> : null}
          </p>
        ) : null}
        {hasTags ? (
          <div className="flex max-h-0 flex-wrap gap-1.5 overflow-hidden opacity-0 transition-all duration-500 group-hover:mt-1 group-hover:max-h-16 group-hover:opacity-100 group-focus-visible:mt-1 group-focus-visible:max-h-16 group-focus-visible:opacity-100">
            {tags!.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] text-white/85 backdrop-blur-sm"
              >
                #{tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </Link>
  );
}
