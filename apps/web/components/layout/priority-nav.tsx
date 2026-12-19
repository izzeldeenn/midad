"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "@midad/ui";

export interface PriorityNavItem {
  href: string;
  label: React.ReactNode;
}

const itemClass =
  "rounded-lg px-3 py-2 text-sm font-medium text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)]";

/**
 * Priority navigation: renders section links in priority order and, by
 * measuring the real available width, automatically moves the links that do
 * not fit into a "More" popover. Re-measures on resize, zoom and font swap so
 * the bar never overflows — no hardcoded per-locale breakpoints.
 */
export function PriorityNav({
  items,
  moreLabel,
  menuLabel,
}: {
  items: PriorityNavItem[];
  moreLabel: string;
  menuLabel?: string;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const cloneRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [visibleCount, setVisibleCount] = useState<number | null>(null);
  const [open, setOpen] = useState(false);

  // ---- measurement ---------------------------------------------------------

  const measure = useCallback(() => {
    const wrapper = wrapperRef.current;
    const clone = cloneRef.current;
    if (!wrapper || !clone) return;
    const children = Array.from(clone.children) as HTMLElement[];
    if (children.length < 2) return;
    const gap = 4; // gap-1
    const widths = children
      .slice(0, -1)
      .map((child) => child.getBoundingClientRect().width);
    const moreWidth =
      children[children.length - 1].getBoundingClientRect().width;
    const available = wrapper.clientWidth;

    const allFit =
      widths.reduce((sum, w) => sum + w, 0) + (widths.length - 1) * gap <=
      available;

    if (allFit) {
      setVisibleCount(widths.length);
      return;
    }

    let count = 0;
    let used = 0;
    while (count < widths.length) {
      const next = widths[count] + (count === 0 ? 0 : gap);
      if (used + next + moreWidth + gap > available) break;
      used += next;
      count += 1;
    }
    setVisibleCount(Math.max(1, count));
  }, []);

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    measure();
  }, [measure]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(wrapper);
    document.fonts?.addEventListener?.("loadingdone", () => measure());
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", () => measure());
    };
  }, [measure]);

  const hiddenCount =
    visibleCount === null ? 0 : Math.max(0, items.length - visibleCount);
  const needsMore = visibleCount === null || hiddenCount > 0;

  useEffect(() => {
    if (open && !needsMore) setOpen(false);
  }, [open, needsMore]);

  // ---- popover -------------------------------------------------------------

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        moreRef.current?.focus();
      }
    }
    function onScroll() {
      setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      const inside =
        menuRef.current?.contains(target) ||
        moreRef.current?.contains(target) ||
        false;
      if (!inside) setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const first = menuRef.current?.querySelector<HTMLElement>(
      '[role="menuitem"]',
    );
    first?.focus();
  }, [open]);

  // reposition (and keep inside the viewport) whenever it reopens or reflows
  useEffect(() => {
    const menu = menuRef.current;
    const button = moreRef.current;
    if (!open || !menu || !button) return;
    const rect = button.getBoundingClientRect();
    const docWidth = document.documentElement.clientWidth;
    menu.style.position = "fixed";
    menu.style.top = `${rect.bottom + 8}px`;
    let left = rect.left;
    if (left + menu.offsetWidth > docWidth - 8) {
      left = docWidth - menu.offsetWidth - 8;
    }
    menu.style.left = `${Math.max(8, left)}px`;
  }, [open, visibleCount]);

  function onMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const menuItems = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    if (menuItems.length === 0) return;
    const focused = document.activeElement as HTMLElement | null;
    const index = focused ? menuItems.indexOf(focused) : -1;
    const next =
      event.key === "ArrowDown"
        ? index < menuItems.length - 1
          ? index + 1
          : 0
        : index > 0
          ? index - 1
          : menuItems.length - 1;
    menuItems[next]?.focus();
  }

  return (
    <nav
      ref={wrapperRef}
      aria-label={menuLabel}
      className="hidden flex-1 min-w-0 overflow-hidden lg:flex"
    >
      <div className="flex items-center gap-1">
        {items
          .slice(0, visibleCount ?? items.length)
          .map((item) => (
            <Link key={item.href} href={item.href} className={itemClass}>
              {item.label}
            </Link>
          ))}
        <button
          ref={moreRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={moreLabel}
          title={moreLabel}
          onClick={() => setOpen((was) => !was)}
          className={cn(
            itemClass,
            "inline-flex items-center gap-1.5",
            !needsMore ? "hidden" : "",
            open ? "bg-[var(--muted)] text-[var(--foreground)]" : "",
          )}
        >
          {moreLabel}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-3.5 transition-transform duration-200",
              open ? "rotate-180" : "",
            )}
          />
        </button>
      </div>

      {/* invisible clone used only to measure every link, always in priority order */}
      <div
        ref={cloneRef}
        aria-hidden="true"
        className="invisible absolute start-0 top-0 -z-10 flex gap-1 pointer-events-none"
      >
        {items.map((item, index) => (
          <span key={`clone-${item.href}-${index}`} className={itemClass}>
            {item.label}
          </span>
        ))}
        <span className={cn(itemClass, "inline-flex items-center gap-1.5")}>
          {moreLabel}
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </span>
      </div>

      {open ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={moreLabel}
          className="fixed z-50 min-w-44 rounded-xl border border-[var(--border)] bg-[var(--card)] p-1.5 shadow-xl outline-none"
          onKeyDown={onMenuKeyDown}
          tabIndex={-1}
        >
          {items.slice(visibleCount ?? items.length).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              role="menuitem"
              className="flex w-full rounded-lg px-3 py-2 text-sm text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:bg-[var(--muted)] focus-visible:text-[var(--foreground)] focus-visible:outline-none"
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </div>
      ) : null}
    </nav>
  );
}
