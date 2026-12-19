"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserRound, BadgeCheck, ShieldCheck, Palette } from "lucide-react";
import { cn } from "@midad/ui";

export function SettingsNav({
  locale,
  labels,
}: {
  locale: string;
  labels: { profile: string; artworks: string; memberships: string; account: string };
}) {
  const pathname = usePathname();

  const items = [
    {
      href: `/${locale}/settings/profile`,
      label: labels.profile,
      icon: UserRound,
      match: "/settings/profile",
    },
    {
      href: `/${locale}/settings/artworks`,
      label: labels.artworks,
      icon: Palette,
      match: "/settings/artworks",
    },
    {
      href: `/${locale}/settings/memberships`,
      label: labels.memberships,
      icon: BadgeCheck,
      match: "/settings/memberships",
    },
    {
      href: `/${locale}/settings/account`,
      label: labels.account,
      icon: ShieldCheck,
      match: "/settings/account",
    },
  ];

  return (
    <nav
      aria-label="settings"
      className="flex gap-1 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--card)] p-1.5 md:flex-col md:overflow-visible"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.includes(item.match);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
