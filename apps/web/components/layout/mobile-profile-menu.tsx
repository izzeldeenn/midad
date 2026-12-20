"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, LogOut, Search, Settings, UserRound } from "lucide-react";
import { signOutAction } from "@/modules/auth/actions";
import { Avatar } from "@/components/ui/avatar";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";

export function MobileProfileMenu({
  locale,
  dict,
  profile,
}: {
  locale: Locale;
  dict: Dictionary;
  profile: { username: string; display_name: string; avatar_url: string | null };
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function closeFromPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    function closeFromKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    window.addEventListener("pointerdown", closeFromPointer);
    window.addEventListener("keydown", closeFromKey);
    menuRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();

    return () => {
      window.removeEventListener("pointerdown", closeFromPointer);
      window.removeEventListener("keydown", closeFromKey);
    };
  }, [open]);

  const itemClass =
    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--muted)] active:bg-[var(--muted)]";

  return (
    <div ref={rootRef} className="relative sm:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={dict.nav.profile}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-11 touch-manipulation items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] active:scale-95"
      >
        <Avatar
          name={profile.display_name}
          src={profile.avatar_url}
          size="sm"
          className="size-9 border-0"
        />
      </button>

      {open ? (
        <div
          ref={menuRef}
          role="menu"
          className="fixed start-2 end-2 top-[calc(5rem+env(safe-area-inset-top))] z-50 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 shadow-xl"
        >
          <Link
            href={`/${locale}/u/${profile.username}`}
            role="menuitem"
            className={itemClass}
            onClick={() => setOpen(false)}
          >
            <UserRound className="size-4" aria-hidden="true" />
            {dict.nav.profile}
          </Link>
          <Link
            href={`/${locale}/search`}
            role="menuitem"
            className={itemClass}
            onClick={() => setOpen(false)}
          >
            <Search className="size-4" aria-hidden="true" />
            {dict.nav.search}
          </Link>
          <Link
            href={`/${locale}/bookmarks`}
            role="menuitem"
            className={itemClass}
            onClick={() => setOpen(false)}
          >
            <Bookmark className="size-4" aria-hidden="true" />
            {dict.nav.bookmarks}
          </Link>
          <Link
            href={`/${locale}/settings/profile`}
            role="menuitem"
            className={itemClass}
            onClick={() => setOpen(false)}
          >
            <Settings className="size-4" aria-hidden="true" />
            {dict.nav.settings}
          </Link>
          <div className="my-1 border-t border-[var(--border)]" />
          <form action={signOutAction}>
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" role="menuitem" className={`${itemClass} w-full text-start`}>
              <LogOut className="size-4 rtl:rotate-180" aria-hidden="true" />
              {dict.nav.logout}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
