"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import { Button, cn } from "@midad/ui";

export interface ViewerImage {
  id: string;
  url: string | null;
}

export function ArtworkViewer({
  images,
  labels,
  title,
}: {
  images: ViewerImage[];
  labels: { previous: string; next: string; imageLabel: string };
  title: string;
}) {
  const [index, setIndex] = useState(0);
  const validImages = images.filter((image): image is { id: string; url: string } =>
    Boolean(image.url),
  );

  if (validImages.length === 0) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--muted)]/40 text-[var(--muted-foreground)]">
        <ImageIcon className="size-10" aria-hidden="true" />
      </div>
    );
  }

  const currentIndex = Math.min(index, validImages.length - 1);
  const current = validImages[currentIndex];

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--muted)]">
        <img
          decoding="async"
          src={current.url}
          alt={`${labels.imageLabel}: ${title}`}
          className="mx-auto max-h-[70vh] w-full object-contain"
        />
        {validImages.length > 1 ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={labels.previous}
              className="absolute start-3 top-1/2 -translate-y-1/2 rounded-full shadow-md"
              onClick={() =>
                setIndex(
                  (currentIndex - 1 + validImages.length) % validImages.length,
                )
              }
            >
              <ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={labels.next}
              className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full shadow-md"
              onClick={() =>
                setIndex((currentIndex + 1) % validImages.length)
              }
            >
              <ChevronRight aria-hidden="true" className="rtl:rotate-180" />
            </Button>
          </>
        ) : null}
      </div>

      {validImages.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {validImages.map((image, itemIndex) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setIndex(itemIndex)}
              aria-label={`${labels.imageLabel} ${itemIndex + 1}`}
              aria-current={itemIndex === currentIndex ? "true" : undefined}
              className={cn(
                "h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 bg-[var(--muted)] transition-opacity",
                itemIndex === currentIndex
                  ? "border-[var(--primary)]"
                  : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              <img
                decoding="async"
                loading="lazy"
                src={image.url}
                alt=""
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
