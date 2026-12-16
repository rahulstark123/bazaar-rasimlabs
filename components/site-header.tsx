"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { content } from "@/data/content";
import { EARLY_ACCESS_HREF, SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

const { nav } = content;
const roundButton = "inline-flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07]";

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  /** The native dialog traps focus and closes on Escape by itself. */
  const menu = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    const frame = requestAnimationFrame(onScroll);
    const wide = window.matchMedia("(min-width: 64rem)");
    const closeMenu = () => menu.current?.close();
    window.addEventListener("scroll", onScroll, { passive: true });
    wide.addEventListener("change", closeMenu);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      wide.removeEventListener("change", closeMenu);
    };
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-2 sm:px-4">
      <nav
        aria-label={nav.label}
        className={cn(
          "mx-auto flex h-16 items-center justify-between gap-4 rounded-full border pl-4 pr-2.5 transition-[max-width,background-color,border-color,box-shadow] duration-500 motion-reduce:transition-none",
          scrolled ? "max-w-5xl border-border bg-background/90 shadow-lg shadow-cobalt-950/10 backdrop-blur-xl" : "max-w-7xl border-transparent",
        )}
      >
        <Link href="/" aria-label={nav.home} className="flex min-h-11 items-center rounded-md">
          <Logo />
        </Link>
        <ul className="hidden lg:flex">
          {nav.links.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="flex min-h-11 items-center rounded-full px-4 text-[0.9rem] font-medium text-foreground/80 hover:bg-foreground/[0.07] hover:text-foreground">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-1">
          <ThemeToggle className="rounded-full border-transparent bg-transparent" />
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link href="/login">{content.auth.logIn}</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <a href={EARLY_ACCESS_HREF}>{content.cta}</a>
          </Button>
          <button type="button" aria-label={nav.openMenu} aria-haspopup="dialog" onClick={() => menu.current?.showModal()} className={cn(roundButton, "lg:hidden")}>
            <Menu className="size-5" aria-hidden="true" />
          </button>
        </div>
      </nav>

      <dialog ref={menu} aria-label={nav.label} className="menu-dialog dark h-dvh w-screen bg-cobalt-900 text-white">
        <div className="flex min-h-full flex-col px-5 pb-8 pt-4">
          <div className="flex items-center justify-between">
            <Logo />
            <button type="button" aria-label={nav.closeMenu} onClick={() => menu.current?.close()} className={roundButton}>
              <X className="size-6" aria-hidden="true" />
            </button>
          </div>
          <ul className="mt-8">
            {nav.links.map((link) => (
              <li key={link.href} className="border-b border-white/15">
                <a href={link.href} onClick={() => menu.current?.close()} className="block py-3 font-display text-[2.25rem] leading-tight">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-8">
            <a href={EARLY_ACCESS_HREF} className="flex min-h-13 items-center justify-center rounded-full bg-white font-semibold text-cobalt-900">
              {content.cta}
            </a>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Link href="/login" className="flex min-h-13 items-center justify-center rounded-full border border-white/50 font-medium">
                {content.auth.logIn}
              </Link>
              <Link href="/signup" className="flex min-h-13 items-center justify-center rounded-full border border-white/50 font-medium">
                {content.auth.signUp}
              </Link>
            </div>
            <a href={`tel:${SITE.phone}`} className="mt-3 flex min-h-11 items-center justify-center tabular-nums text-white/85">
              {SITE.phoneDisplay}
            </a>
          </div>
        </div>
      </dialog>
    </header>
  );
}
