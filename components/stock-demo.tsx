"use client";

import { useReducer } from "react";
import { RotateCcw } from "lucide-react";
import { Goods } from "@/components/goods";
import { Button } from "@/components/ui/button";
import { content } from "@/data/content";
import { demoReducer, freeToSell, initialStock } from "@/lib/demo-stock";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { demo } = content;
const VISIBLE_ENTRIES = 5;

/** A working sample: the counter and the online page share one stock, and every change becomes an entry. */
export function StockDemo() {
  const [stock, dispatch] = useReducer(demoReducer, initialStock);
  const free = freeToSell(stock);
  const soldOut = free === 0;

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-border bg-card lg:grid-cols-[1fr_1.15fr_1fr]">
      <div className="flex flex-col p-6 sm:p-8">
        <h3 className="text-lg font-semibold">{demo.counter}</h3>
        {/* One bottle for each unit. Those kept aside for online orders are faded. */}
        <div aria-hidden="true" className="mt-8 flex h-24 items-end gap-1 border-b-8 border-sand-300">
          {Array.from({ length: stock.onShelf }, (_, index) => (
            <Goods key={index} name="bottle" className={cn("h-20 w-auto min-w-0 max-w-16 flex-1 transition-opacity", index >= free && "opacity-30")} />
          ))}
        </div>
        <p className="mt-5 font-medium">{demo.product}</p>
        <p className="text-sm tabular-nums text-muted-foreground">
          {demo.productNote}, {formatPaise(demo.price)}
        </p>
        <Button size="lg" className="mt-6 w-full lg:mt-auto" disabled={soldOut} onClick={() => dispatch("sell")}>
          {demo.counterButton}
        </Button>
      </div>

      <div className="order-last border-t border-border bg-cobalt-50 p-6 sm:p-8 lg:order-none lg:border-x lg:border-t-0 dark:bg-muted">
        <dl aria-live="polite" aria-atomic="true">
          <div className="flex items-end justify-between gap-4">
            <dt className="pb-2 text-lg font-semibold">{demo.free}</dt>
            <dd className="font-display text-8xl leading-[0.8] tabular-nums text-brand">{free}</dd>
          </div>
          <div className="mt-6 flex justify-between gap-4 border-t border-foreground/15 py-2.5 text-sm">
            <dt className="text-muted-foreground">{demo.onShelf}</dt>
            <dd className="font-semibold tabular-nums">{stock.onShelf}</dd>
          </div>
          <div className="flex justify-between gap-4 border-y border-foreground/15 py-2.5 text-sm">
            <dt className="text-muted-foreground">{demo.keptAside}</dt>
            <dd className="font-semibold tabular-nums">{stock.reserved}</dd>
          </div>
        </dl>

        <div className="mt-7 flex items-center justify-between">
          <h3 className="text-sm font-semibold">{demo.history}</h3>
          <button
            type="button"
            onClick={() => dispatch("reset")}
            className="-mr-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-medium text-brand hover:bg-foreground/5"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {demo.reset}
          </button>
        </div>
        <ol className="h-44 overflow-hidden text-sm">
          {stock.entries.slice(0, VISIBLE_ENTRIES).map((entry) => (
            <li key={entry.id} className="entry-in flex h-[2.2rem] items-center gap-3 tabular-nums">
              <span className={cn("w-7 font-semibold", entry.change > 0 ? "text-brand" : "text-notice")}>
                {entry.change > 0 ? "+" : "−"}
                {Math.abs(entry.change)}
              </span>
              <span className="min-w-0 flex-1 truncate">{demo.entries[entry.kind]}</span>
              <span className="whitespace-nowrap text-muted-foreground">
                {entry.free} {demo.freeAfter}
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-col border-t border-border p-6 sm:p-8 lg:border-t-0">
        <h3 className="text-lg font-semibold">{demo.online}</h3>
        <div className="paper mt-6 flex items-center gap-4 rounded-2xl border border-border bg-white p-4 lg:block">
          <div className={cn("flex w-24 shrink-0 justify-center rounded-xl bg-cobalt-50 py-4 transition-opacity lg:w-auto", soldOut && "opacity-50")}>
            <Goods name="bottle" className="h-20 w-auto" />
          </div>
          <div className="lg:mt-4">
            <p className="font-medium">{demo.product}</p>
            <p className="tabular-nums">{formatPaise(demo.price)}</p>
            <p className={cn("mt-1 text-sm font-semibold", soldOut ? "text-sand-700" : "text-cobalt-700")}>{soldOut ? demo.soldOut : demo.available}</p>
          </div>
        </div>
        <div className="mt-6 grid gap-2 lg:mt-auto lg:pt-6">
          <Button size="lg" disabled={soldOut} onClick={() => dispatch("order")}>
            {demo.onlineButton}
          </Button>
          <Button variant="ghost" disabled={stock.reserved === 0} onClick={() => dispatch("cancel")}>
            {demo.cancelButton}
          </Button>
        </div>
      </div>
    </div>
  );
}
