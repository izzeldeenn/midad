"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const THEME_STORAGE_KEY = "midad-theme";
const THEME_CHANGE_EVENT = "midad-theme-change";

function isDarkTheme() {
  return (
    document.documentElement.classList.contains("dark") ||
    document.documentElement.dataset.theme === "dark"
  );
}

function applyTheme(dark: boolean) {
  const element = document.documentElement;
  element.classList.toggle("dark", dark);
  element.dataset.theme = dark ? "dark" : "light";
  element.style.colorScheme = dark ? "dark" : "light";
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

function getSnapshot() {
  return isDarkTheme();
}

function getServerSnapshot() {
  return false;
}

export function ThemeToggle({ label }: { label: string }) {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useLayoutEffect(() => {
    // Re-apply after a Strict Mode remount clears the inline script's attributes.
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      // Storage can be unavailable in private browsing.
    }
    const dark = stored
      ? stored === "dark"
      : window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    applyTheme(Boolean(dark));
  }, []);

  function toggle() {
    const next = !isDarkTheme();
    applyTheme(next);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Storage can be unavailable in private browsing.
    }
  }

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        toggle();
      }}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className="relative z-10 inline-flex size-9 touch-manipulation items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] transition-colors active:scale-95 hover:bg-[var(--muted)]"
    >
      <Sun className="hidden size-4 dark:block" aria-hidden="true" />
      <Moon className="size-4 dark:hidden" aria-hidden="true" />
    </button>
  );
}
