"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

import { THEME_KEY } from "@/lib/theme";

/** The sun/moon button: see src/lib/theme.ts. */
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const isDark = () => document.documentElement.classList.contains("dark");

function setDark(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  try {
    if (dark) localStorage.setItem(THEME_KEY, "dark");
    else localStorage.removeItem(THEME_KEY);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  listeners.forEach((fn) => fn());
}

export function ThemeToggle({ className = "", iconClass = "w-5 h-5" }: { className?: string; iconClass?: string }) {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return (
    <button
      type="button"
      onClick={() => setDark(!dark)}
      className={className}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      {dark ? <Sun className={iconClass} aria-hidden /> : <Moon className={iconClass} aria-hidden />}
    </button>
  );
}

/** The same switch as a row of the phone menu (the header has no room for a fifth button on narrow phones). */
export function ThemeMenuRow() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  return (
    <button
      type="button"
      onClick={() => setDark(!dark)}
      className="w-full flex items-center gap-3 px-1 min-h-[48px] rounded-lg text-[15px] font-semibold text-ink hover:bg-subtle active:bg-subtle text-left"
      aria-pressed={dark}
    >
      {dark ? <Sun className="w-5 h-5 text-navy shrink-0" aria-hidden /> : <Moon className="w-5 h-5 text-navy shrink-0" aria-hidden />}
      <span className="flex-1">Dark mode</span>
      <span
        className={`relative inline-flex w-10 h-6 shrink-0 rounded-full transition-colors ${dark ? "bg-navy-solid" : "bg-line"}`}
        aria-hidden
      >
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${dark ? "translate-x-4" : ""}`} />
      </span>
    </button>
  );
}
