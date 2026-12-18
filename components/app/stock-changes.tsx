"use client";

import { useState } from "react";
import { ListFilter, X } from "lucide-react";
import { EntryList } from "@/components/app/entry-list";
import { Empty, PageHeading } from "@/components/app/parts";
import { StockDialog } from "@/components/app/stock-dialog";
import { StockTabs } from "@/components/app/transfers/transfer-parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog } from "@/components/ui/field";
import { appText } from "@/data/content";
import { ALL, type Entry, type EntryKind } from "@/lib/inventory/model";
import { dayKey, daysAgoKey, formatDate } from "@/lib/inventory/time";

const { stock: text, kinds } = appText;
const PAGE = 20;
const GROUPS: Record<keyof typeof text.filterGroups, EntryKind[]> = {
  hand: ["opening", "in", "out", "damage", "return", "count"],
  sold: ["sale", "onlineSale", "saleCancelled"],
  bought: ["purchase", "vendorReturn", "billCancelled"],
  shops: ["transferOut", "transferIn", "transferBack"],
};

/** Every kind of change in one place. The list behind follows each tap, so there is nothing to save. */
function FilterDialog({ chosen, onChange, onClose }: { chosen: EntryKind[]; onChange: (kinds: EntryKind[]) => void; onClose: () => void }) {
  return (
    <Dialog title={text.filter} lead={text.filterLead} onClose={onClose}>
      <div className="mt-6 grid gap-6">
        {(Object.keys(GROUPS) as (keyof typeof GROUPS)[]).map((group) => (
          <fieldset key={group}>
            <legend className="font-medium">{text.filterGroups[group]}</legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {GROUPS[group].map((kind) => (
                <ChoicePill key={kind} type="checkbox" checked={chosen.includes(kind)} onChange={() => onChange(chosen.includes(kind) ? chosen.filter((item) => item !== kind) : [...chosen, kind])}>
                  {kinds[kind]}
                </ChoicePill>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-8 flex gap-3">
        <Button onClick={onClose} className="h-13 flex-1 text-base">
          {text.filterShow}
        </Button>
        <Button variant="outline" disabled={chosen.length === 0} onClick={() => onChange([])} className="h-13 px-7 text-base">
          {text.filterClear}
        </Button>
      </div>
    </Dialog>
  );
}

export function StockChanges() {
  const { state, scope } = useStore();
  const [chosen, setChosen] = useState<EntryKind[]>([]);
  const [filtering, setFiltering] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [updating, setUpdating] = useState(false);
  const entries = state.entries.filter((entry) => (scope === ALL || entry.shopId === scope) && (chosen.length === 0 || chosen.includes(entry.kind)));
  function choose(next: EntryKind[]) {
    setChosen(next);
    setLimit(PAGE);
  }

  const days: [string, Entry[]][] = [];
  for (const entry of entries.slice(0, limit)) {
    const day = dayKey(entry.at);
    const last = days.at(-1);
    if (last?.[0] === day) last[1].push(entry);
    else days.push([day, [entry]]);
  }
  const dayName = (day: string) => (day === daysAgoKey(0) ? text.today : day === daysAgoKey(1) ? text.yesterday : formatDate(day));

  return (
    <>
      <PageHeading
        title={text.title}
        lead={text.changesLead}
        action={
          <Button onClick={() => setUpdating(true)} className="h-13 px-6 text-base">
            {text.update}
          </Button>
        }
      />
      <StockTabs />
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button variant="outline" aria-haspopup="dialog" onClick={() => setFiltering(true)} className="h-11 px-5 text-base">
          <ListFilter aria-hidden="true" />
          {text.filterButton}
          {chosen.length > 0 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-sm tabular-nums text-brand-foreground">{chosen.length}</span>}
        </Button>
        {chosen.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-label={`${text.filterRemove} ${kinds[kind]}`}
            onClick={() => choose(chosen.filter((item) => item !== kind))}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-secondary pl-4 pr-3 text-secondary-foreground hover:bg-secondary/80"
          >
            {kinds[kind]}
            <X className="size-4" aria-hidden="true" />
          </button>
        ))}
      </div>
      {entries.length === 0 ? (
        <div className="mt-8">
          <Empty title={text.empty}>{text.emptyText}</Empty>
        </div>
      ) : (
        days.map(([day, list]) => (
          <section key={day} className="mt-9">
            <h2 className="border-b-2 border-foreground pb-2 font-semibold">{dayName(day)}</h2>
            <EntryList entries={list} product />
          </section>
        ))
      )}
      {entries.length > limit && (
        <Button variant="outline" onClick={() => setLimit(limit + PAGE)} className="mt-6">
          {text.more}
        </Button>
      )}
      {filtering && <FilterDialog chosen={chosen} onChange={choose} onClose={() => setFiltering(false)} />}
      {updating && <StockDialog onClose={() => setUpdating(false)} />}
    </>
  );
}
