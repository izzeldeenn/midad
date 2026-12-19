import Link from "next/link";
import { cn } from "@midad/ui";

export function BrandMark({
  className,
  size = 36,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id="midad-mark-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#b54627" />
          <stop offset="0.55" stopColor="#a33a1f" />
          <stop offset="1" stopColor="#6f2413" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#midad-mark-bg)" />
      <path
        d="M20 6.5L29.2 17.6L23.4 31.2H16.6L10.8 17.6L20 6.5Z"
        fill="#fff8ec"
      />
      <path
        d="M20 6.5L29.2 17.6L23.4 31.2H20V6.5Z"
        fill="#f0dfc4"
        opacity="0.65"
      />
      <path d="M11.6 17.6H28.4" stroke="#d9a441" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="20" cy="21" r="2.7" fill="#a33a1f" />
      <path d="M20 23.7V31" stroke="#a33a1f" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="20" cy="13.5" r="1.5" fill="#d9a441" />
    </svg>
  );
}

export function BrandLink({
  locale,
  dict,
  compact = false,
  className,
}: {
  locale: string;
  dict: { brand: { name: string; latin: string; tagline: string } };
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={`/${locale}`}
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
        className,
      )}
      aria-label={`${dict.brand.name} — ${dict.brand.tagline}`}
    >
      <BrandMark className="transition-transform duration-300 group-hover:-rotate-3" />
      <span className="flex flex-col leading-none">
        <span className="font-display text-2xl font-bold tracking-tight text-[var(--foreground)]">
          {dict.brand.name}
          {!compact ? (
            <span className="ms-2 align-middle font-sans text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-[var(--muted-foreground)]">
              {dict.brand.latin}
            </span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}
