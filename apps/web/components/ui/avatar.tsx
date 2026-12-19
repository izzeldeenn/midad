import { cn } from "@midad/ui";
import { initials } from "@/lib/localize";

const sizeClasses = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-lg",
  xl: "size-24 text-2xl",
};

export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof sizeClasses;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--card)] bg-gradient-to-br from-[var(--primary)] to-[var(--art-2)] font-bold text-[var(--primary-foreground)] shadow-soft",
        sizeClasses[size],
        className,
      )}
    >
      {src ? (
        <img
          decoding="async"
          src={src}
          alt={name}
          className="size-full object-cover"
          loading="lazy"
        />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
    </span>
  );
}
