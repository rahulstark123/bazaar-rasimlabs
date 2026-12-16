import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind class names, letting later classes win conflicts. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Spread on every link that leaves this site, so it opens in a new tab and the visitor keeps this page. */
export const newTab = { target: "_blank", rel: "noopener noreferrer" } as const;
