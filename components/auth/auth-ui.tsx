"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldError, FormError } from "@/components/ui/field";
import { content } from "@/data/content";
import { PRIVACY_URL, TERMS_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

const { auth } = content;
export const textLink = "font-medium text-brand underline-offset-4 hover:underline";

/** `focus` moves the reader here when a new step replaces the old one. */
export function StepHeading({ title, children, focus = false }: { title: string; children: ReactNode; focus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <div>
      <h1 ref={ref} tabIndex={-1} className="break-words font-display text-[2.75rem] leading-[1.02] tracking-[-0.025em] outline-none sm:text-6xl">
        {title}
      </h1>
      <p className="mt-4 text-pretty text-lg leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

export function SubmitButton({ busy, busyLabel, children }: { busy: boolean; busyLabel: string; children: ReactNode }) {
  return (
    <Button type="submit" disabled={busy} aria-live="polite" className="h-13 w-full text-base">
      {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      {busy ? busyLabel : children}
    </Button>
  );
}

/** `allowed` is asked first. It returns false when something is still missing, such as the terms. */
export function GoogleSection({ allowed }: { allowed?: () => Promise<boolean> }) {
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setError(null);
    if (allowed && !(await allowed())) return;
    // TODO: turn Google on in Supabase, then start it here.
    setError(auth.errors.google);
  }

  return (
    <div>
      <p className="my-6 flex items-center gap-4 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {auth.or}
        <span className="h-px flex-1 bg-border" />
      </p>
      <Button type="button" variant="outline" onClick={onClick} className="h-13 w-full gap-3 bg-card text-base">
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
        {auth.google}
      </Button>
      <div className={cn(error && "mt-3")}>
        <FormError message={error} />
      </div>
    </div>
  );
}

/** Never ticked for the visitor. The links open in a new tab, so nothing typed is lost. */
export function TermsCheck({ error, ...props }: Omit<ComponentProps<"input">, "type" | "id"> & { error?: string }) {
  const external = { target: "_blank", rel: "noopener", className: textLink };
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-start gap-3.5 py-2">
        <input type="checkbox" id="terms" aria-required aria-invalid={Boolean(error)} aria-describedby={error ? "terms-error" : undefined} className="mt-0.5 size-5 shrink-0 accent-brand" {...props} />
        <span className="text-pretty leading-relaxed">
          {auth.terms.start}{" "}
          <a href={TERMS_URL} {...external}>
            {auth.terms.terms}
            <span className="sr-only"> {content.newTab}</span>
          </a>{" "}
          {auth.terms.and}{" "}
          <a href={PRIVACY_URL} {...external}>
            {auth.terms.privacy}
            <span className="sr-only"> {content.newTab}</span>
          </a>
          .
        </span>
      </label>
      <FieldError id="terms-error" message={error} />
    </div>
  );
}

export function AuthSwitch({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <p className="mt-8 border-t border-border pt-4 text-center text-muted-foreground">
      {text}{" "}
      <Link href={href} className={cn(textLink, "inline-flex min-h-11 items-center")}>
        {label}
      </Link>
    </p>
  );
}

const NOTES: Record<string, string> = { "old-link": auth.errors.oldLink, "log-in": auth.checkEmail.logIn };

/** Why the visitor is here, when a link from an email brought them. */
export function LinkNote() {
  const note = NOTES[useSearchParams().get("note") ?? ""];
  return note ? (
    <p role="status" className="mt-6 rounded-xl bg-sand-200 p-4 font-medium text-cobalt-950">
      {note}
    </p>
  ) : null;
}
