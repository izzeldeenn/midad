"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@midad/ui";

export interface ViewerImage {
  id: string;
  url: string | null;
}

export interface ArtworkViewerLabels {
  previous: string;
  next: string;
  imageLabel: string;
  openImage: string;
  closeImage: string;
  zoomIn: string;
  zoomOut: string;
  resetZoom: string;
  zoomHint: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const INITIAL_VIEW = { scale: 1, x: 0, y: 0 };

interface GestureState {
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  pinchDistance: number;
  pinchScale: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function ArtworkViewer({
  images,
  labels,
  title,
}: {
  images: ViewerImage[];
  labels: ArtworkViewerLabels;
  title: string;
}) {
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [view, setView] = useState(INITIAL_VIEW);
  const [isDragging, setIsDragging] = useState(false);

  const validImages = images.filter(
    (image): image is { id: string; url: string } => Boolean(image.url),
  );
  const currentIndex = Math.min(
    index,
    Math.max(validImages.length - 1, 0),
  );
  const current = validImages[currentIndex];

  const viewRef = useRef(view);
  const stageRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<GestureState | null>(null);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const resetView = useCallback(() => {
    setView(INITIAL_VIEW);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    setView(INITIAL_VIEW);
    setIsDragging(false);
    pointersRef.current.clear();
    gestureRef.current = null;
  }, []);

  const goTo = useCallback(
    (nextIndex: number) => {
      if (validImages.length === 0) return;
      const normalized =
        ((nextIndex % validImages.length) + validImages.length) %
        validImages.length;
      setIndex(normalized);
      setView(INITIAL_VIEW);
    },
    [validImages.length],
  );

  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const currentView = viewRef.current;
      const nextScale = clamp(
        currentView.scale * factor,
        MIN_ZOOM,
        MAX_ZOOM,
      );
      if (Math.abs(nextScale - currentView.scale) < 0.001) return;
      if (nextScale <= MIN_ZOOM) {
        setView(INITIAL_VIEW);
        return;
      }

      let focalX = 0;
      let focalY = 0;
      if (
        clientX !== undefined &&
        clientY !== undefined &&
        stageRef.current
      ) {
        const rect = stageRef.current.getBoundingClientRect();
        focalX = clientX - rect.left - rect.width / 2;
        focalY = clientY - rect.top - rect.height / 2;
      }

      const ratio = nextScale / currentView.scale;
      setView({
        scale: nextScale,
        x: focalX - (focalX - currentView.x) * ratio,
        y: focalY - (focalY - currentView.y) * ratio,
      });
    },
    [],
  );

  useEffect(() => {
    if (!lightboxOpen) return;
    const node = stageRef.current;
    if (!node) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.15 : 1 / 1.15;
      zoomAt(factor, event.clientX, event.clientY);
    };
    node.addEventListener("wheel", handleWheel, { passive: false });
    return () => node.removeEventListener("wheel", handleWheel);
  }, [lightboxOpen, zoomAt]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeLightbox();
      } else if (event.key === "+" || event.key === "=") {
        zoomAt(1.2);
      } else if (event.key === "-") {
        zoomAt(1 / 1.2);
      } else if (event.key === "0") {
        resetView();
      } else if (event.key === "ArrowRight" && validImages.length > 1) {
        goTo(currentIndex + 1);
      } else if (event.key === "ArrowLeft" && validImages.length > 1) {
        goTo(currentIndex - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [
    lightboxOpen,
    closeLightbox,
    zoomAt,
    resetView,
    goTo,
    validImages.length,
    currentIndex,
  ]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [lightboxOpen]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const points = Array.from(pointersRef.current.values());
    setIsDragging(true);

    if (points.length === 1) {
      gestureRef.current = {
        startX: points[0].x,
        startY: points[0].y,
        originX: viewRef.current.x,
        originY: viewRef.current.y,
        pinchDistance: 0,
        pinchScale: viewRef.current.scale,
      };
    } else if (points.length === 2) {
      const distance = Math.hypot(
        points[1].x - points[0].x,
        points[1].y - points[0].y,
      );
      gestureRef.current = {
        startX: (points[0].x + points[1].x) / 2,
        startY: (points[0].y + points[1].y) / 2,
        originX: viewRef.current.x,
        originY: viewRef.current.y,
        pinchDistance: distance,
        pinchScale: viewRef.current.scale,
      };
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const points = Array.from(pointersRef.current.values());
    const gesture = gestureRef.current;
    if (!gesture) return;

    if (points.length >= 2) {
      const [a, b] = points;
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      if (gesture.pinchDistance <= 0 || distance <= 0) return;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const nextScale = clamp(
        gesture.pinchScale * (distance / gesture.pinchDistance),
        MIN_ZOOM,
        MAX_ZOOM,
      );
      if (nextScale <= MIN_ZOOM) {
        setView(INITIAL_VIEW);
        return;
      }
      setView({
        scale: nextScale,
        x: gesture.originX + (midX - gesture.startX),
        y: gesture.originY + (midY - gesture.startY),
      });
    } else if (points.length === 1 && viewRef.current.scale > MIN_ZOOM) {
      const point = points[0];
      setView({
        ...viewRef.current,
        x: gesture.originX + (point.x - gesture.startX),
        y: gesture.originY + (point.y - gesture.startY),
      });
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const points = Array.from(pointersRef.current.values());
    if (points.length === 1) {
      gestureRef.current = {
        startX: points[0].x,
        startY: points[0].y,
        originX: viewRef.current.x,
        originY: viewRef.current.y,
        pinchDistance: 0,
        pinchScale: viewRef.current.scale,
      };
      return;
    }
    if (points.length === 0) {
      gestureRef.current = null;
      setIsDragging(false);
    }
  };

  const handleDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return;
    if (viewRef.current.scale > MIN_ZOOM) {
      resetView();
      return;
    }
    zoomAt(2.5, event.clientX, event.clientY);
  };

  if (validImages.length === 0) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-[0.75rem] bg-[var(--muted)] text-[var(--muted-foreground)]">
        <ImageIcon className="size-10" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="group relative overflow-hidden rounded-[0.75rem] bg-[var(--muted)]">
        <button
          type="button"
          onClick={() => {
            setView(INITIAL_VIEW);
            setLightboxOpen(true);
          }}
          aria-label={labels.openImage}
          className="block w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
        >
          <img
            decoding="async"
            src={current.url}
            alt={`${labels.imageLabel}: ${title}`}
            className="mx-auto max-h-[64vh] w-full object-contain"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute end-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/45 px-3 py-1.5 text-[11px] font-medium text-white opacity-0 backdrop-blur-md transition group-hover:opacity-100 group-focus-within:opacity-100"
          >
            <Maximize2 className="size-3.5" />
            {labels.openImage}
          </span>
        </button>

        {validImages.length > 1 ? (
          <>
            <button
              type="button"
              aria-label={labels.previous}
              className="absolute start-3 top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/35 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              onClick={() => goTo(currentIndex - 1)}
            >
              <ChevronLeft
                aria-hidden="true"
                className="size-5 rtl:rotate-180"
              />
            </button>
            <button
              type="button"
              aria-label={labels.next}
              className="absolute end-3 top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/35 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              onClick={() => goTo(currentIndex + 1)}
            >
              <ChevronRight
                aria-hidden="true"
                className="size-5 rtl:rotate-180"
              />
            </button>
          </>
        ) : null}
      </div>

      {validImages.length > 1 ? (
        <div className="flex justify-center gap-2.5 overflow-x-auto pb-1">
          {validImages.map((image, itemIndex) => (
            <button
              key={image.id}
              type="button"
              onClick={() => goTo(itemIndex)}
              aria-label={`${labels.imageLabel} ${itemIndex + 1}`}
              aria-current={itemIndex === currentIndex ? "true" : undefined}
              className={cn(
                "relative h-16 w-20 shrink-0 overflow-hidden rounded-[0.5rem] border-2 bg-[var(--muted)] transition duration-300",
                itemIndex === currentIndex
                  ? "scale-[1.03] border-[var(--accent-strong)] opacity-100 shadow-[0_8px_18px_-10px_rgba(20,15,5,0.75)]"
                  : "border-transparent opacity-55 hover:opacity-100",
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

      {lightboxOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={title}
              className="fixed inset-0 z-[100] flex flex-col bg-black/93 backdrop-blur-md"
              onClick={closeLightbox}
            >
              <div
                className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-medium text-white/90 sm:text-base">
                    {title}
                  </p>
                  {validImages.length > 1 ? (
                    <p
                      dir="ltr"
                      className="mt-0.5 text-xs text-white/50"
                    >
                      {currentIndex + 1} / {validImages.length}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/10 p-1 text-white backdrop-blur-md">
                  <button
                    type="button"
                    aria-label={labels.zoomOut}
                    onClick={() => zoomAt(1 / 1.25)}
                    className="flex size-9 items-center justify-center rounded-full transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    <ZoomOut className="size-4" aria-hidden="true" />
                  </button>
                  <span
                    dir="ltr"
                    className="w-12 text-center text-xs tabular-nums text-white/75"
                  >
                    {Math.round(view.scale * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label={labels.zoomIn}
                    onClick={() => zoomAt(1.25)}
                    className="flex size-9 items-center justify-center rounded-full transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    <ZoomIn className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={labels.resetZoom}
                    onClick={resetView}
                    className="flex size-9 items-center justify-center rounded-full transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    <RotateCcw className="size-4" aria-hidden="true" />
                  </button>
                  <span
                    aria-hidden="true"
                    className="mx-1 h-5 w-px bg-white/15"
                  />
                  <button
                    type="button"
                    aria-label={labels.closeImage}
                    onClick={closeLightbox}
                    className="flex size-9 items-center justify-center rounded-full transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                ref={stageRef}
                className={cn(
                  "relative flex-1 select-none overflow-hidden",
                  view.scale > MIN_ZOOM
                    ? isDragging
                      ? "cursor-grabbing"
                      : "cursor-grab"
                    : "cursor-zoom-in",
                )}
                style={{ touchAction: "none" }}
                onClick={(event) => event.stopPropagation()}
                onDoubleClick={handleDoubleClick}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 sm:p-10">
                  <img
                    decoding="async"
                    src={current.url}
                    alt={`${labels.imageLabel}: ${title}`}
                    draggable={false}
                    className={cn(
                      "max-h-full max-w-full select-none object-contain shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] will-change-transform",
                      !isDragging && "transition-transform duration-200 ease-out",
                    )}
                    style={{
                      transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
                    }}
                  />
                </div>

                {validImages.length > 1 ? (
                  <>
                    <button
                      type="button"
                      aria-label={labels.previous}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={(event) => {
                        event.stopPropagation();
                        goTo(currentIndex - 1);
                      }}
                      className="absolute start-4 top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    >
                      <ChevronLeft
                        aria-hidden="true"
                        className="size-5 rtl:rotate-180"
                      />
                    </button>
                    <button
                      type="button"
                      aria-label={labels.next}
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={(event) => {
                        event.stopPropagation();
                        goTo(currentIndex + 1);
                      }}
                      className="absolute end-4 top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white backdrop-blur-md transition hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    >
                      <ChevronRight
                        aria-hidden="true"
                        className="size-5 rtl:rotate-180"
                      />
                    </button>
                  </>
                ) : null}

                <div className="pointer-events-none absolute inset-x-0 bottom-4 hidden justify-center sm:flex">
                  <span className="rounded-full border border-white/10 bg-black/45 px-4 py-1.5 text-xs text-white/65 backdrop-blur-md">
                    {labels.zoomHint}
                  </span>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
