import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[var(--accent-soft)] text-[var(--accent-strong)]",
        secondary:
          "border-transparent bg-[var(--muted)] text-[var(--muted-foreground)]",
        success:
          "border-transparent bg-[var(--success-soft)] text-[var(--success)]",
        warning:
          "border-transparent bg-[var(--warning-soft)] text-[var(--warning)]",
        destructive:
          "border-transparent bg-[var(--destructive-soft)] text-[var(--destructive)]",
        outline: "border-[var(--border-strong)] text-[var(--foreground)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export function Alert({
  variant = "info",
  title,
  children,
  className,
}: {
  variant?: "info" | "success" | "warning" | "destructive";
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const styles: Record<NonNullable<typeof variant>, string> = {
    info: "border-[var(--info-border)] bg-[var(--info-soft)] text-[var(--foreground)]",
    success:
      "border-[var(--success-border)] bg-[var(--success-soft)] text-[var(--foreground)]",
    warning:
      "border-[var(--warning-border)] bg-[var(--warning-soft)] text-[var(--foreground)]",
    destructive:
      "border-[var(--destructive-border)] bg-[var(--destructive-soft)] text-[var(--destructive)]",
  };
  return (
    <div
      role={variant === "destructive" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-4 py-3 text-sm leading-relaxed",
        styles[variant],
        className,
      )}
    >
      {title ? <p className="mb-1 font-semibold">{title}</p> : null}
      {children}
    </div>
  );
}
