"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Wrapper, control, describe, type Shared } from "@/components/ui/field";
import { findPlaces } from "@/lib/find-places";
import { cn } from "@/lib/utils";

type ComboFieldProps = Shared & {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  /** Shown in the list when nothing matches. Typing something else is always allowed. */
  none: string;
};

/** A dropdown with a search. A name that is not in the list can be typed. */
export function ComboField({ id, label, hint, error, name, value, onChange, options, none }: ComboFieldProps) {
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  /** Nothing is typed yet, so a chosen name does not hide the others. */
  const [fresh, setFresh] = useState(true);
  const [active, setActive] = useState(-1);
  const shared = { id, label, hint, error };
  const found = open ? findPlaces(options, fresh ? "" : value) : [];

  useEffect(() => {
    if (active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function show() {
    setOpen(true);
    setFresh(true);
    setActive(-1);
  }
  function pick(option: string) {
    onChange(option);
    setOpen(false);
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((now) => Math.max(0, Math.min(found.length - 1, now + step)));
    } else if (event.key === "Enter" && open && found[active]) {
      event.preventDefault();
      pick(found[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <Wrapper {...shared}>
      <input
        {...describe(shared)}
        name={name}
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && found[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        maxLength={60}
        onFocus={show}
        onClick={() => !open && show()}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setFresh(false);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
        className={cn(control, "pr-11")}
      />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      {open && (
        // Pressing the mouse here must not take the focus out of the field, because that closes the list.
        <div onMouseDown={(event) => event.preventDefault()} className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-foreground/25 bg-card shadow-[0_16px_32px_-12px_rgb(0_0_0/0.35)]">
          <ul ref={list} id={listId} role="listbox" aria-label={label} className="max-h-66 overflow-y-auto overscroll-contain">
            {found.map((option, index) => (
              <li key={option} id={`${listId}-${index}`} role="option" aria-selected={option === value} onClick={() => pick(option)} className={cn("flex min-h-11 cursor-pointer items-center px-4 hover:bg-foreground/[0.07]", index === active && "bg-foreground/[0.1]", option === value && "font-semibold text-brand")}>
                {option}
              </li>
            ))}
          </ul>
          {!found.length && (
            <p role="status" className="px-4 py-3.5 text-sm text-muted-foreground">
              {none}
            </p>
          )}
        </div>
      )}
    </Wrapper>
  );
}
