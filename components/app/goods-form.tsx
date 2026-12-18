"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { ProductPicture } from "@/components/app/parts";
import { matches } from "@/components/app/product-list";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, DialogCancel, FormError } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { appText } from "@/data/content";
import type { Shop } from "@/lib/inventory/model";
import { formatPaise } from "@/lib/money";
import { catalogue, cheapestOf } from "@/lib/online/shop";
import { cn } from "@/lib/utils";

const { online } = appText;
const { listing: text } = online;
const FILTERS = ["all", "active", "inactive"] as const;
type Filter = (typeof FILTERS)[number];

/** Chooses which goods customers see on one shop's page. Nothing changes for customers until it is saved. */
export function GoodsForm({ shop, onClose }: { shop: Shop; onClose: () => void }) {
  const { state, free, keep } = useStore();
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set(shop.online.hidden));
  const [search, setSearch] = useState("");
  // A filter keeps the rows it had when it was chosen, so a row does not jump away right after it is switched.
  const [filter, setFilter] = useState<{ by: Filter; hidden: ReadonlySet<string> }>({ by: "all", hidden });
  const [error, setError] = useState<string | null>(null);

  const goods = catalogue(state, free, { ...shop, online: { ...shop.online, hidden: [] } });
  const active = goods.filter((item) => !hidden.has(item.id)).length;
  const counts = { all: goods.length, active, inactive: goods.length - active };
  const rows = goods.filter((item) => {
    const product = state.products.find(({ id }) => id === item.id);
    return product && matches(product, search) && (filter.by === "all" || filter.hidden.has(item.id) === (filter.by === "inactive"));
  });
  const changed = hidden.size !== shop.online.hidden.length || shop.online.hidden.some((id) => !hidden.has(id));

  function set(ids: string[], show: boolean) {
    setHidden((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (show) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }
  async function save() {
    const saved = await keep("saveOnline", { shopId: shop.id, change: { hidden: [...hidden] } }, text.saved);
    if (saved.ok) onClose();
    else setError(saved.message);
  }
  const ids = rows.map((item) => item.id);

  return (
    <Dialog size="medium" changed={changed} title={text.title} lead={`${shop.name}. ${text.lead}`} onClose={onClose}>
      <div className="relative mt-5">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          aria-label={appText.sale.search}
          placeholder={appText.sale.search}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-13 w-full rounded-full border border-foreground/45 bg-card pl-12 pr-5 text-base placeholder:text-muted-foreground"
        />
      </div>
      <div role="radiogroup" aria-label={text.title} className="mt-3 flex flex-wrap gap-2">
        {FILTERS.map((by) => (
          <ChoicePill key={by} type="radio" name="goods-filter" checked={filter.by === by} onChange={() => setFilter({ by, hidden })} className="tabular-nums">
            {text.filters[by]} {counts[by]}
          </ChoicePill>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">{text.none}</p>
      ) : (
        <>
          <div className="-ml-4 mt-2 flex flex-wrap">
            <Button variant="ghost" disabled={ids.every((id) => !hidden.has(id))} onClick={() => set(ids, true)} className="text-brand">
              {text.allOn}
            </Button>
            <Button variant="ghost" disabled={ids.every((id) => hidden.has(id))} onClick={() => set(ids, false)} className="text-brand">
              {text.allOff}
            </Button>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {rows.map((item) => {
              const on = !hidden.has(item.id);
              return (
                <li key={item.id} className="flex items-center gap-4 py-2.5">
                  <ProductPicture product={item} className={cn("size-12 text-xl", !on && "opacity-50")} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("font-medium leading-snug", !on && "text-muted-foreground")}>{item.name}</p>
                    <p className="text-sm tabular-nums text-muted-foreground">
                      {formatPaise(cheapestOf(item).price)}
                      {item.soldOut && `, ${online.soldOut}`}
                    </p>
                  </div>
                  <span aria-hidden="true" className={cn("text-sm", on ? "font-medium text-brand" : "text-muted-foreground")}>
                    {on ? text.filters.active : text.filters.inactive}
                  </span>
                  <Switch checked={on} label={item.name} onChange={() => set([item.id], !on)} />
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="sticky -bottom-5 -mx-5 -mb-5 grid gap-3 border-t border-border bg-background px-5 py-4 sm:-bottom-8 sm:-mx-8 sm:-mb-8 sm:px-8">
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <Button onClick={save} disabled={!changed} className="h-13 flex-1 text-base sm:flex-none sm:px-10">
            {text.save}
          </Button>
          <DialogCancel />
        </div>
      </div>
    </Dialog>
  );
}
