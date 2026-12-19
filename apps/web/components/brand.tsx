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
      height={(size * 180) / 275}
      viewBox="0 0 275 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path
        d="M 11.0,165.0 L 16.0,164.0 L 19.0,165.0 L 20.0,164.0 L 21.0,165.0 L 32.0,165.0 L 33.0,164.0 L 34.0,165.0 L 39.0,165.0 L 40.0,164.0 L 42.0,165.0 L 49.0,165.0 L 50.0,164.0 L 55.0,164.0 L 56.0,165.0 L 72.0,165.0 L 73.0,164.0 L 74.0,165.0 L 92.0,165.0 L 91.0,163.0 L 92.0,162.0 L 92.0,155.0 L 91.0,154.0 L 92.0,153.0 L 91.0,152.0 L 92.0,148.0 L 91.0,147.0 L 92.0,145.0 L 91.0,132.0 L 92.0,130.0 L 91.0,129.0 L 93.0,125.0 L 93.0,116.0 L 94.0,115.0 L 93.0,109.0 L 94.0,108.0 L 95.0,109.0 L 97.0,101.0 L 96.0,100.0 L 98.0,99.0 L 100.0,94.0 L 101.0,95.0 L 104.0,94.0 L 108.0,98.0 L 109.0,102.0 L 111.0,103.0 L 110.0,105.0 L 112.0,107.0 L 111.0,108.0 L 113.0,118.0 L 115.0,119.0 L 114.0,122.0 L 117.0,133.0 L 119.0,136.0 L 119.0,139.0 L 126.0,154.0 L 133.0,162.0 L 140.0,165.0 L 144.0,164.0 L 145.0,165.0 L 155.0,165.0 L 158.0,164.0 L 159.0,162.0 L 161.0,163.0 L 167.0,158.0 L 170.0,154.0 L 170.0,152.0 L 173.0,150.0 L 180.0,140.0 L 179.0,139.0 L 186.0,132.0 L 192.0,128.0 L 193.0,129.0 L 194.0,128.0 L 200.0,133.0 L 199.0,134.0 L 202.0,141.0 L 203.0,150.0 L 205.0,151.0 L 204.0,155.0 L 206.0,157.0 L 205.0,160.0 L 207.0,161.0 L 206.0,162.0 L 207.0,165.0 L 228.0,165.0 L 229.0,163.0 L 231.0,164.0 L 232.0,162.0 L 233.0,163.0 L 235.0,162.0 L 242.0,155.0 L 249.0,146.0 L 249.0,144.0 L 252.0,142.0 L 260.0,132.0 L 260.0,123.0 L 258.0,121.0 L 259.0,120.0 L 258.0,119.0 L 259.0,117.0 L 258.0,114.0 L 259.0,113.0 L 260.0,114.0 L 260.0,107.0 L 258.0,105.0 L 260.0,102.0 L 260.0,88.0 L 259.0,87.0 L 224.0,87.0 L 222.0,89.0 L 220.0,88.0 L 215.0,89.0 L 212.0,92.0 L 211.0,91.0 L 204.0,97.0 L 205.0,98.0 L 202.0,100.0 L 203.0,101.0 L 201.0,102.0 L 202.0,103.0 L 199.0,105.0 L 198.0,107.0 L 199.0,108.0 L 196.0,110.0 L 197.0,111.0 L 194.0,113.0 L 195.0,114.0 L 192.0,116.0 L 193.0,117.0 L 188.0,120.0 L 186.0,123.0 L 184.0,122.0 L 182.0,124.0 L 181.0,123.0 L 175.0,124.0 L 174.0,123.0 L 175.0,122.0 L 173.0,122.0 L 171.0,120.0 L 170.0,121.0 L 165.0,116.0 L 166.0,115.0 L 164.0,113.0 L 161.0,105.0 L 159.0,103.0 L 160.0,101.0 L 158.0,99.0 L 159.0,98.0 L 159.0,94.0 L 157.0,89.0 L 158.0,87.0 L 158.0,79.0 L 157.0,78.0 L 158.0,77.0 L 157.0,72.0 L 158.0,71.0 L 157.0,69.0 L 158.0,68.0 L 157.0,63.0 L 158.0,61.0 L 157.0,58.0 L 158.0,48.0 L 145.0,48.0 L 144.0,49.0 L 141.0,48.0 L 120.0,48.0 L 118.0,50.0 L 116.0,49.0 L 108.0,53.0 L 103.0,58.0 L 86.0,80.0 L 85.0,83.0 L 78.0,90.0 L 79.0,91.0 L 67.0,102.0 L 58.0,112.0 L 59.0,113.0 L 49.0,122.0 L 50.0,123.0 L 39.0,133.0 L 39.0,135.0 L 30.0,143.0 L 29.0,146.0 L 20.0,154.0 L 21.0,155.0 Z"
        fill="currentColor"
      />
      <circle cx="228.8" cy="42.4" r="32.0" fill="#2457FF" />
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
