"use client";

import { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AlertCircle, ChevronDown, Eye, EyeOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { cn } from "@/lib/utils";

export const control =
  "h-13 w-full min-w-0 rounded-xl border border-foreground/45 bg-card px-4 text-base placeholder:text-muted-foreground aria-invalid:border-red-700 dark:aria-invalid:border-red-300";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-2 flex gap-2 text-sm font-medium text-red-700 dark:text-red-300">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

/** A problem with the whole form, such as no connection. */
export function FormError({ message }: { message: string | null }) {
  return (
    <div role="alert">
      {message && (
        <p className="flex gap-2.5 rounded-xl bg-red-50 p-4 text-sm font-medium text-red-800 dark:bg-red-950/60 dark:text-red-200">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {message}
        </p>
      )}
    </div>
  );
}

export type Shared = { id: string; label: string; hint?: ReactNode; error?: string; optional?: boolean };

export function Wrapper({ id, label, hint, error, optional, children }: Shared & { children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="font-medium">
        {label}
        {optional && <span className="text-sm font-normal text-muted-foreground"> ({appText.optional})</span>}
      </label>
      <div className="relative mt-2">{children}</div>
      <FieldError id={`${id}-error`} message={error} />
      {hint && (
        <p id={`${id}-hint`} className="mt-2 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

export const describe = ({ id, hint, error, optional }: Shared) => ({
  id,
  "aria-required": !optional,
  "aria-invalid": Boolean(error),
  "aria-describedby": [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined,
});

export function Field({ id, label, hint, error, optional, prefix, className, ...props }: ComponentProps<"input"> & Shared & { prefix?: string }) {
  const shared = { id, label, hint, error, optional };
  return (
    <Wrapper {...shared}>
      {prefix && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 flex items-center tabular-nums text-muted-foreground">
          {prefix}
        </span>
      )}
      <input {...describe(shared)} className={cn(control, prefix && (prefix.length > 1 ? "pl-14" : "pl-9"), className)} {...props} />
    </Wrapper>
  );
}

type Dial = { code: string; name: string; dial: string };

/** A phone number with the country chosen in front of it. `country` is the chosen one, `select` goes to the list. */
export function PhoneField({ id, label, hint, error, countries, country, select, selectLabel, className, ...props }: Omit<ComponentProps<"input">, "type"> & Shared & { countries: Dial[]; country: string; select: ComponentProps<"select">; selectLabel: string }) {
  const shared = { id, label, hint, error };
  return (
    <Wrapper {...shared}>
      <div className="flex gap-2">
        <span className="relative flex h-13 shrink-0 items-center gap-2 rounded-xl border border-foreground/45 bg-card px-3.5 tabular-nums has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
          <span aria-hidden="true" className="font-medium">
            {country} {countries.find((item) => item.code === country)?.dial}
          </span>
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
          {/* The real list lies on top, so a phone opens its own picker. */}
          <select aria-label={selectLabel} {...select} className="absolute inset-0 size-full cursor-pointer appearance-none bg-card text-base text-foreground opacity-0">
            {countries.map(({ code, name, dial }) => (
              <option key={code} value={code}>
                {name} ({dial})
              </option>
            ))}
          </select>
        </span>
        <input {...describe(shared)} type="tel" className={cn(control, "tabular-nums", className)} {...props} />
      </div>
    </Wrapper>
  );
}

/** A password with a button to see what was typed. It is hidden again each time the form opens. */
export function PasswordField({ id, label, hint, error, className, ...props }: Omit<ComponentProps<"input">, "type"> & Shared) {
  const [shown, setShown] = useState(false);
  const shared = { id, label, hint, error };
  const Icon = shown ? EyeOff : Eye;
  return (
    <Wrapper {...shared}>
      <input {...describe(shared)} type={shown ? "text" : "password"} autoCapitalize="none" spellCheck={false} className={cn(control, "pr-14", className)} {...props} />
      <button type="button" aria-label={`${shown ? appText.hidePassword : appText.showPassword}: ${label}`} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-1 my-auto flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:text-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </button>
    </Wrapper>
  );
}

export function TextAreaField({ id, label, hint, error, optional, className, ...props }: ComponentProps<"textarea"> & Shared) {
  const shared = { id, label, hint, error, optional };
  return (
    <Wrapper {...shared}>
      <textarea rows={4} {...describe(shared)} className={cn(control, "block h-auto py-3", className)} {...props} />
    </Wrapper>
  );
}

export function SelectField({ id, label, hint, error, optional, className, children, ...props }: ComponentProps<"select"> & Shared) {
  const shared = { id, label, hint, error, optional };
  return (
    <Wrapper {...shared}>
      <select {...describe(shared)} className={cn(control, "cursor-pointer appearance-none pr-11", className)} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </Wrapper>
  );
}

/** A choice shown as a pill. Works for radio buttons and checkboxes. */
export function ChoicePill({ children, className, ...props }: ComponentProps<"input">) {
  return (
    <label
      className={cn(
        "relative flex min-h-11 cursor-pointer items-center whitespace-nowrap rounded-full border border-foreground/45 bg-card px-4 has-checked:border-brand has-checked:bg-brand has-checked:font-medium has-checked:text-brand-foreground has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring",
        className,
      )}
    >
      <input className="sr-only" {...props} />
      {children}
    </label>
  );
}

const CloseContext = createContext<() => void>(() => {});

/** Closes the dialog it is in, asking first when something would be lost. */
export function DialogCancel({ className, children = appText.cancel }: { className?: string; children?: React.ReactNode }) {
  return (
    <Button type="button" variant="outline" onClick={useContext(CloseContext)} className={cn("h-13 px-7 text-base", className)}>
      {children}
    </Button>
  );
}

const SIZES = { small: "sm:max-w-lg", medium: "sm:max-w-3xl", large: "sm:h-[94dvh] sm:max-w-6xl" };

/**
 * Opens as soon as it is mounted: from the bottom on a phone, in the middle on wide screens. Escape closes it.
 * With `guard`, closing after typing asks first. Pass `changed` when changes are not made by typing.
 */
export function Dialog({ title, lead, onClose, size = "small", guard = false, changed = false, children }: { title: string; lead?: string; onClose: () => void; size?: keyof typeof SIZES; guard?: boolean; changed?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  const close = () => (changed || (guard && typed.current) ? setAsking(true) : onClose());
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onInput={() => {
        typed.current = true;
      }}
      onCancel={(event) => {
        // A file picker that is closed without choosing also sends "cancel".
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        close();
      }}
      className={cn("mx-0 mb-0 mt-auto max-h-[94dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-background px-5 pb-5 text-foreground backdrop:bg-cobalt-950/60 sm:m-auto sm:rounded-3xl sm:px-8 sm:pb-8", SIZES[size])}
    >
      <div className="sticky top-0 z-30 -mx-5 flex items-start justify-between gap-4 bg-background px-5 pb-3 pt-5 sm:-mx-8 sm:px-8 sm:pt-7">
        <h2 className="wrap-anywhere font-display text-3xl leading-tight">{title}</h2>
        <button type="button" onClick={close} aria-label={appText.close} className="-mr-2 -mt-1 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07]">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      {lead && <p className="text-pretty text-muted-foreground">{lead}</p>}
      <CloseContext value={close}>{children}</CloseContext>
      {asking && (
        <Dialog title={appText.discard.title} onClose={() => setAsking(false)}>
          <p className="mt-1 text-muted-foreground">{appText.discard.text}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button type="button" onClick={() => setAsking(false)} className="h-13 flex-1 text-base">
              {appText.discard.stay}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} className="h-13 flex-1 text-base">
              {appText.discard.leave}
            </Button>
          </div>
        </Dialog>
      )}
    </dialog>
  );
}
