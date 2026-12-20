import Link from "next/link";
import {
  Bookmark,
  LogIn,
  Search,
  Settings,
  Shield,
  UserPlus,
  LogOut,
} from "lucide-react";
import { buttonVariants, cn } from "@midad/ui";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/types";
import type { SessionContext } from "@/lib/session";
import { signOutAction } from "@/modules/auth/actions";
import { BrandLink } from "@/components/brand";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { PriorityNav } from "@/components/layout/priority-nav";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Avatar } from "@/components/ui/avatar";
import { MobileProfileMenu } from "@/components/layout/mobile-profile-menu";

export function SiteHeader({
  locale,
  dict,
  session,
}: {
  locale: Locale;
  dict: Dictionary;
  session: SessionContext;
}) {
  const navItems = [
    { href: `/${locale}`, label: dict.nav.home },
    { href: `/${locale}/feed`, label: dict.nav.feed },
    { href: `/${locale}/exhibitions`, label: dict.nav.exhibitions },
    { href: `/${locale}/developers`, label: dict.nav.developers },
  ];

  const isStaff = session.roles.some((role) =>
    ["administrator", "global_moderator", "university_moderator"].includes(
      role.slug,
    ),
  );
  const profileHref = session.profile
    ? `/${locale}/u/${session.profile.username}`
    : `/${locale}/settings/profile`;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--background)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-1.5 px-2 sm:gap-3 sm:px-6">
        <BrandLink locale={locale} dict={dict} />

        <PriorityNav
          items={[
            ...navItems,
            ...(session.user && isStaff
              ? [
                  {
                    href: `/${locale}/admin`,
                    label: (
                      <>
                        <Shield className="size-3.5" aria-hidden="true" />
                        {dict.nav.admin}
                      </>
                    ),
                  },
                ]
              : []),
          ]}
          moreLabel={dict.nav.more}
          menuLabel={dict.nav.menu}
        />

        <div className="ms-auto flex items-center gap-1.5 lg:ms-0">
          <Link
            href={`/${locale}/search`}
            aria-label={dict.nav.search}
            title={dict.nav.search}
            className="hidden size-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] transition-colors hover:bg-[var(--muted)] sm:inline-flex"
          >
            <Search className="size-4" aria-hidden="true" />
          </Link>
          <LocaleSwitcher locale={locale} label={dict.common.switchLanguage} />
          <ThemeToggle label={dict.common.themeToggle} />

          {session.user && session.profile ? (
            <>
              <Link
                href={`/${locale}/bookmarks`}
                aria-label={dict.nav.bookmarks}
                title={dict.nav.bookmarks}
                className="hidden size-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] transition-colors hover:bg-[var(--muted)] sm:inline-flex"
              >
                <Bookmark className="size-4" aria-hidden="true" />
              </Link>
              <Link
                href={profileHref}
                className="ms-1 hidden items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] py-1 pe-3 ps-1 text-sm font-medium transition-colors hover:bg-[var(--muted)] sm:inline-flex"
                title={dict.nav.profile}
              >
                <Avatar
                  name={session.profile.display_name}
                  src={session.profile.avatar_url}
                  size="sm"
                  className="size-7 border-0"
                />
                <span className="max-w-28 truncate">
                  {session.profile.display_name}
                </span>
              </Link>
              <MobileProfileMenu
                locale={locale}
                dict={dict}
                profile={{
                  username: session.profile.username,
                  display_name: session.profile.display_name,
                  avatar_url: session.profile.avatar_url,
                }}
              />
              <Link
                href={`/${locale}/settings/profile`}
                aria-label={dict.nav.settings}
                title={dict.nav.settings}
                className="hidden size-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] transition-colors hover:bg-[var(--muted)] sm:inline-flex"
              >
                <Settings className="size-4" aria-hidden="true" />
              </Link>
              <form action={signOutAction} className="hidden sm:block">
                <input type="hidden" name="locale" value={locale} />
                <button
                  type="submit"
                  aria-label={dict.nav.logout}
                  title={dict.nav.logout}
                  className="inline-flex size-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] transition-colors hover:bg-[var(--muted)]"
                >
                  <LogOut className="size-4 rtl:rotate-180" aria-hidden="true" />
                </button>
              </form>
            </>
          ) : (
            <div className="ms-1 flex items-center gap-2">
              <Link
                href={`/${locale}/login`}
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "hidden sm:inline-flex",
                )}
              >
                <LogIn className="size-3.5" aria-hidden="true" />
                {dict.nav.login}
              </Link>
              <Link
                href={`/${locale}/register`}
                aria-label={dict.nav.register}
                className={cn(buttonVariants({ size: "sm" }), "px-2.5 sm:px-3")}
              >
                <UserPlus className="size-3.5" aria-hidden="true" />
                <span className="hidden min-[390px]:inline">{dict.nav.register}</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      <nav
        className="scrollbar-none flex items-center gap-1 overflow-x-auto overscroll-x-contain border-t border-[var(--border)] px-2 py-1.5 sm:px-4 lg:hidden"
        aria-label={dict.nav.menu}
      >
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
          >
            {item.label}
          </Link>
        ))}
        {session.user && isStaff ? (
          <Link
            href={`/${locale}/admin`}
            className="shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
          >
            {dict.nav.admin}
          </Link>
        ) : null}
      </nav>
    </header>
  );
}
