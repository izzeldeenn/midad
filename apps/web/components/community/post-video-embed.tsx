"use client";

import { useState } from "react";
import { ExternalLink, Play, Video } from "lucide-react";
import { parseVideoUrl } from "@midad/shared";

export interface PostVideoLabels {
  videoLabel: string;
  videoPlay: string;
  videoProviderYoutube: string;
  videoProviderVimeo: string;
  videoWatchOnYoutube: string;
  videoWatchOnVimeo: string;
}

export function PostVideoEmbed({
  url,
  labels,
}: {
  url: string;
  labels: PostVideoLabels;
}) {
  const [playing, setPlaying] = useState(false);
  const parsed = parseVideoUrl(url);

  if (!parsed) return null;

  const providerName =
    parsed.provider === "youtube"
      ? labels.videoProviderYoutube
      : labels.videoProviderVimeo;
  const watchLabel =
    parsed.provider === "youtube"
      ? labels.videoWatchOnYoutube
      : labels.videoWatchOnVimeo;

  if (playing) {
    const embedSrc =
      parsed.provider === "youtube"
        ? `${parsed.embedUrl}?autoplay=1&rel=0`
        : `${parsed.embedUrl}${parsed.embedUrl.includes("?") ? "&" : "?"}autoplay=1`;

    return (
      <div className="overflow-hidden rounded-[1.2rem] border border-[var(--border)] bg-black shadow-[0_26px_60px_-40px_rgba(12,16,32,0.85)]">
        <div className="relative aspect-video w-full">
          <iframe
            src={embedSrc}
            title={`${labels.videoLabel} — ${providerName}`}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="group relative aspect-video w-full overflow-hidden rounded-[1.2rem] border border-[var(--border)] bg-[#0d1020] shadow-[0_26px_60px_-40px_rgba(12,16,32,0.85)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(70% 80% at 18% 15%, rgba(93,76,145,0.6), transparent 60%), radial-gradient(65% 75% at 85% 90%, rgba(227,111,97,0.48), transparent 65%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.1]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
          backgroundSize: "34px 34px",
          maskImage: "radial-gradient(75% 70% at 50% 50%, black, transparent 90%)",
        }}
      />

      <span
        aria-hidden="true"
        className="pointer-events-none absolute start-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-[11px] font-medium text-white/85 backdrop-blur-md"
      >
        <Video className="size-3.5" />
        {providerName}
      </span>

      <button
        type="button"
        onClick={() => setPlaying(true)}
        aria-label={labels.videoPlay}
        className="absolute inset-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/80"
      >
        <span className="flex size-16 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur-md transition duration-300 group-hover:scale-105 group-hover:bg-white/25 sm:size-20">
          <Play
            className="ms-1 size-7 fill-current sm:size-8"
            aria-hidden="true"
          />
        </span>
      </button>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-4">
        <span className="text-xs font-medium text-white/80">
          {labels.videoPlay}
        </span>
        <a
          href={parsed.canonicalUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-[11px] font-medium text-white/90 backdrop-blur-md transition hover:bg-black/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          {watchLabel}
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
