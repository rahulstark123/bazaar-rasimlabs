"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { offsetOf, placeOf } from "@/lib/inventory/time";
import { cn } from "@/lib/utils";

const { timeZone: text } = appText;
const MOST = 60;
/** Names people type that are not in the zone's own name. */
const ALSO: Record<string, string> = { "Asia/Kolkata": "India IST Delhi Mumbai", "Asia/Calcutta": "India IST Delhi Mumbai", "Asia/Dubai": "UAE", "Asia/Kathmandu": "Nepal", "Asia/Dhaka": "Bangladesh", "Asia/Riyadh": "Saudi Arabia", "Europe/London": "UK Britain", "America/New_York": "USA US", "Asia/Singapore": "Singapore", "Asia/Karachi": "Pakistan", "Asia/Colombo": "Sri Lanka" };

type Place = { zone: string; place: string; offset: string; words: string };

function allPlaces(current: string, here: string): Place[] {
  const now = Date.now();
  const zones = new Set([current, here, ...Intl.supportedValuesOf("timeZone").map((zone) => zone.replace("Asia/Calcutta", "Asia/Kolkata"))]);
  return [...zones].map((zone) => {
    const place = placeOf(zone);
    const offset = offsetOf(zone, now);
    return { zone, place, offset, words: `${zone} ${place} ${offset} ${ALSO[zone] ?? ""}`.toLowerCase() };
  });
}

/** Where the business's times are shown. Opened from the clock on top. */
export function TimeZoneDialog({ onClose }: { onClose: () => void }) {
  const { state, keep } = useStore();
  // Some devices still call India's zone by its old name.
  const here = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone.replace("Asia/Calcutta", "Asia/Kolkata"), []);
  const places = useMemo(() => allPlaces(state.timeZone, here), [state.timeZone, here]);
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState(state.timeZone);
  const [error, setError] = useState<string | null>(null);
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = places.filter((item) => words.every((word) => item.words.includes(word)));
  // The chosen one and this device's stay on top, so they are never lost in a long list.
  const shown = [...found.filter((item) => item.zone === chosen || item.zone === here), ...found.filter((item) => item.zone !== chosen && item.zone !== here)].slice(0, MOST);

  async function save() {
    if (chosen === state.timeZone) return onClose();
    const saved = await keep("saveTimeZone", { timeZone: chosen }, text.saved);
    if (saved.ok) onClose();
    else setError(saved.message);
  }
  return (
    <Dialog title={text.title} lead={text.lead} onClose={onClose}>
      <div className="relative mt-5">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          autoComplete="off"
          aria-label={text.search}
          placeholder={text.search}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-13 w-full rounded-full border border-foreground/45 bg-background pl-12 pr-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      {here !== chosen && (
        <Button variant="outline" onClick={() => setChosen(here)} className="mt-3 w-full">
          {text.here}: {placeOf(here)}
        </Button>
      )}
      <div role="radiogroup" aria-label={text.title} className="mt-4 max-h-[45dvh] overflow-y-auto rounded-2xl border border-border">
        {shown.length === 0 && <p className="p-5 text-center text-muted-foreground">{text.none}</p>}
        {shown.map((item) => {
          const on = item.zone === chosen;
          return (
            <button
              key={item.zone}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setChosen(item.zone)}
              className={cn("flex min-h-13 w-full cursor-pointer items-center gap-3 border-b border-border px-4 py-2.5 text-left last:border-b-0 hover:bg-foreground/[0.05]", on && "bg-cobalt-50 dark:bg-muted")}
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.place}</span>
                <span className="block truncate text-sm text-muted-foreground">{item.zone}</span>
              </span>
              <span className="text-sm tabular-nums text-muted-foreground">{item.offset}</span>
              <Check aria-hidden="true" className={cn("size-5 shrink-0 text-brand", !on && "invisible")} />
            </button>
          );
        })}
      </div>
      <FormError message={error} />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={save} className="h-13 flex-1 text-base">
          {text.save}
        </Button>
        <DialogCancel />
      </div>
    </Dialog>
  );
}
