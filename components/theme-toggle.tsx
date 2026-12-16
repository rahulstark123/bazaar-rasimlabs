"use client";

import { Moon, Sun } from "lucide-react";
import { content } from "@/data/content";
import { cn } from "@/lib/utils";

/**
 * Toggles the `dark` class on <html> and remembers the choice.
 * The initial theme is applied by an inline script in app/layout.tsx to avoid a flash.
 */
export function ThemeToggle({ className }: { className?: string }) {
  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle("dark");
    try {
      localStorage.setItem("theme", isDark ? "dark" : "light");
    } catch {
      // Storage can be blocked (private mode); the toggle still works for this visit.
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={content.nav.toggleTheme}
      className={cn(
        "inline-flex size-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground",
        className,
      )}
    >
      <Sun className="size-4 dark:hidden" aria-hidden="true" />
      <Moon className="hidden size-4 dark:block" aria-hidden="true" />
    </button>
  );
}
