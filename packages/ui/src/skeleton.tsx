import * as React from "react";
import { cn } from "./cn";

/**
 * Neutral placeholder block used by route-level loading screens.
 * Purely decorative: hidden from assistive tech, the surrounding
 * loading region announces the state instead.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-[var(--muted)]", className)}
      {...props}
    />
  );
}
