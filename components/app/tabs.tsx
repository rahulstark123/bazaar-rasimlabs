"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Links between the pages of one section. */
export function Tabs({ label, items }: { label: string; items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="mt-7 flex gap-6 border-b sm:gap-7 border-border">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={pathname === item.href ? "page" : undefined}
          className={cn("-mb-px flex min-h-12 items-center border-b-3 text-lg", pathname === item.href ? "border-brand font-semibold text-brand" : "border-transparent text-muted-foreground hover:text-foreground")}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
