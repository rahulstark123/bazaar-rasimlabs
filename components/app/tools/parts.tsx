"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Puts values in place of {name} in a sentence. */
export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? String(values[key]) : all));

/** A row of a result: a name on the left, the amount on the right. */
export function Line({ label, value, big = false, note }: { label: string; value: string; big?: boolean; note?: string }) {
  return (
    <div className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3", big && "border-t border-foreground/20")}>
      <dt className={cn("text-muted-foreground", big && "font-medium text-foreground")}>{label}</dt>
      <dd className={cn("text-right tabular-nums", big ? "font-display text-3xl text-brand" : "text-lg font-medium")}>{value}</dd>
      {note && <dd className="w-full text-sm text-muted-foreground">{note}</dd>}
    </div>
  );
}

export function Result({ children }: { children: ReactNode }) {
  return (
    <dl aria-live="polite" className="mt-5 divide-y divide-border rounded-2xl bg-muted/60 px-5">
      {children}
    </dl>
  );
}

/** A value kept in this browser, so a count or a note is still there after the page is closed. */
export function useKept<T>(key: string, empty: T, isValid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      return isValid(saved) ? saved : empty;
    } catch {
      return empty;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // A full or blocked storage only means it is not kept.
    }
  }, [key, value]);
  return [value, setValue] as const;
}
