"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { DESIGN_PREVIEWS } from "@/components/design-previews";
import { content } from "@/data/content";
import { cn } from "@/lib/utils";

const { designs } = content;

/** Tabs that swap the shop design on the phone. Arrow keys, Home and End move between them. */
export function DesignPicker() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = designs.items.length;
  const current = designs.items[active];
  const Preview = DESIGN_PREVIEWS[current.id as keyof typeof DESIGN_PREVIEWS];

  function onKeyDown(event: KeyboardEvent) {
    const next = {
      ArrowDown: (active + 1) % count,
      ArrowRight: (active + 1) % count,
      ArrowUp: (active - 1 + count) % count,
      ArrowLeft: (active - 1 + count) % count,
      Home: 0,
      End: count - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="mt-12 grid gap-10 lg:mt-16 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
      <div role="tablist" aria-label={designs.tabsLabel} onKeyDown={onKeyDown} className="grid grid-cols-2 content-center gap-x-5 lg:grid-cols-1">
        {designs.items.map((item, index) => {
          const selected = index === active;
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`design-tab-${item.id}`}
              aria-selected={selected}
              aria-controls="design-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(index)}
              className={cn(
                "cursor-pointer border-t-2 py-4 text-left transition-colors lg:py-6",
                selected ? "border-sand-400 text-white" : "border-white/20 text-white/70 hover:border-white/50 hover:text-white",
              )}
            >
              <span className="block font-display text-2xl leading-tight sm:text-4xl lg:text-5xl">{item.name}</span>
              <span className="mt-1 block text-sm text-white/75">{item.suits}</span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id="design-panel" aria-labelledby={`design-tab-${current.id}`} tabIndex={0} className="rounded-3xl">
        <p className="min-h-[5.25rem] text-pretty leading-relaxed text-white/85">{current.text}</p>
        <div className="paper mx-auto mt-4 w-full max-w-[21rem] rounded-[2.5rem] bg-black p-2.5 shadow-2xl ring-1 ring-white/20">
          {/* A picture of a shop page, not a working one, so assistive technology skips its details. */}
          <div aria-hidden="true" className="flex h-[35rem] flex-col overflow-hidden rounded-[1.9rem] bg-white">
            <p className="bg-muted py-2.5 text-center text-xs text-muted-foreground">{designs.address}</p>
            <div key={current.id} className="entry-in min-h-0 flex-1">
              <Preview />
            </div>
          </div>
        </div>
        <p className="mt-4 text-center text-sm text-white/70">{content.sample}</p>
      </div>
    </div>
  );
}
