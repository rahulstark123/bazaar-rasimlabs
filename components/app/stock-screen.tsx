"use client";

import { useState } from "react";
import { EntryList } from "@/components/app/entry-list";
import { Empty, PageHeading } from "@/components/app/parts";
import { StockDialog } from "@/components/app/stock-dialog";
import { StockTabs } from "@/components/app/transfers/transfer-parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { ALL, type Entry, type EntryKind } from "@/lib/inventory/model";
import { dayKey, daysAgoKey, formatDate } from "@/lib/inventory/time";

const { stock: text, kinds } = appText;
const PAGE = 20;

export function StockScreen() {
  const { state, scope } = useStore();
  const [kind, setKind] = useState<EntryKind | "">("");
  const [limit, setLimit] = useState(PAGE);
  const [updating, setUpdating] = useState(false);
  const entries = state.entries.filter((entry) => (scope === ALL || entry.shopId === scope) && (!kind || entry.kind === kind));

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
        lead={text.lead}
        action={
          <Button onClick={() => setUpdating(true)} className="h-13 px-6 text-base">
            {text.update}
          </Button>
        }
      />
      <StockTabs />
      <div role="radiogroup" aria-label={text.filter} className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] py-1.5 sm:mx-0 sm:flex-wrap sm:px-0">
        {[["", text.allKinds], ...Object.entries(kinds)].map(([value, label]) => (
          <ChoicePill
            key={value}
            type="radio"
            name="kind-filter"
            checked={kind === value}
            onChange={() => {
              setKind(value as EntryKind | "");
              setLimit(PAGE);
            }}
          >
            {label}
          </ChoicePill>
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
      {updating && <StockDialog onClose={() => setUpdating(false)} />}
    </>
  );
}
