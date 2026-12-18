"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { SaleTabs, billPath } from "@/components/app/billing/bill-parts";
import { Empty, PageHeading } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Badge } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { ALL, creditOf, type Sale } from "@/lib/inventory/model";
import { dayKey, daysAgoKey, formatDate, formatTime } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";

const { bills: text } = appText.billing;
const PAGE = 25;
type Filter = keyof typeof text.filters;
const FITS: Record<Filter, (sale: Sale) => boolean> = {
  all: () => true,
  later: (sale) => !sale.returnOf && creditOf(sale) > 0,
  returned: (sale) => sale.returnOf !== null,
  cancelled: (sale) => sale.cancelled !== null,
};

export function BillsScreen() {
  const { state, scope } = useStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const shopName = (id: string) => state.shops.find((shop) => shop.id === id)?.name;
  const people = new Map(state.customers.map((customer) => [customer.id, customer.name]));
  const buyers = new Map(state.webOrders.map((order) => [order.id, order.name]));
  const nameOf = (sale: Sale) => people.get(sale.customerId ?? "") ?? buyers.get(sale.orderId ?? "") ?? "";
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const mine = state.sales.filter((sale) => scope === ALL || sale.shopId === scope);
  const found = mine.filter((sale) => FITS[filter](sale) && words.every((word) => [sale.number, nameOf(sale), ...sale.lines.map((line) => line.name)].join(" ").toLowerCase().includes(word)));

  const days: [string, Sale[]][] = [];
  for (const sale of found.slice(0, limit)) {
    const day = dayKey(sale.at);
    const last = days.at(-1);
    if (last?.[0] === day) last[1].push(sale);
    else days.push([day, [sale]]);
  }
  const dayName = (day: string) => (day === daysAgoKey(0) ? appText.stock.today : day === daysAgoKey(1) ? appText.stock.yesterday : formatDate(day));

  return (
    <>
      <PageHeading title={text.title} lead={text.lead} />
      <SaleTabs />
      {mine.length === 0 ? (
        <div className="mt-8">
          <Empty
            title={text.none}
            action={
              <Button asChild className="h-13 px-6 text-base">
                <Link href="/dashboard/sale">{appText.sale.title}</Link>
              </Button>
            }
          >
            {text.noneText}
          </Empty>
        </div>
      ) : (
        <>
          <div className="relative mt-7">
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              aria-label={text.search}
              placeholder={text.search}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setLimit(PAGE);
              }}
              className="h-13 w-full rounded-full border border-foreground/45 bg-card pl-12 pr-5 text-base placeholder:text-muted-foreground"
            />
          </div>
          <div role="radiogroup" aria-label={appText.stock.filter} className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(text.filters) as Filter[]).map((value) => (
              <ChoicePill
                key={value}
                type="radio"
                name="bill-filter"
                checked={filter === value}
                onChange={() => {
                  setFilter(value);
                  setLimit(PAGE);
                }}
              >
                {text.filters[value]}
              </ChoicePill>
            ))}
          </div>
          {found.length === 0 && (
            <div className="mt-8">
              <Empty title={text.empty}>{text.emptyText}</Empty>
            </div>
          )}
          {days.map(([day, list]) => (
            <section key={day} className="mt-8">
              <h2 className="border-b-2 border-foreground pb-2 font-semibold">{dayName(day)}</h2>
              <ul className="divide-y divide-border border-b border-border">
                {list.map((sale) => {
                  const due = creditOf(sale);
                  const name = nameOf(sale);
                  return (
                    <li key={sale.id}>
                      <Link href={billPath(sale.returnOf ?? sale.id)} className="group flex items-start justify-between gap-5 py-4">
                        <span className="min-w-0">
                          <span className="wrap-anywhere block font-medium underline-offset-4 group-hover:underline">
                            {sale.number}
                            {name && `, ${name}`}
                          </span>
                          <span className="line-clamp-2 block text-sm text-muted-foreground">
                            {sale.returnOf && `${text.returnLine} ${state.sales.find((item) => item.id === sale.returnOf)?.number}: `}
                            {sale.lines.map((line) => line.name).join(", ")}
                          </span>
                          <span className="block text-sm tabular-nums text-muted-foreground">{[formatTime(sale.at), scope === ALL && shopName(sale.shopId), sale.orderId && text.online].filter(Boolean).join(" · ")}</span>
                        </span>
                        <span className="shrink-0 text-right tabular-nums">
                          <span className={sale.cancelled ? "block text-lg text-muted-foreground line-through" : "block text-lg font-semibold"}>{formatPaise(sale.total)}</span>
                          {sale.cancelled ? <Badge tone="quiet">{text.cancelled}</Badge> : !sale.returnOf && due > 0 && <Badge tone="wait">{`${text.parts.credit} ${formatPaise(due)}`}</Badge>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {found.length > limit && (
            <Button variant="outline" onClick={() => setLimit(limit + PAGE)} className="mt-6">
              {text.more}
            </Button>
          )}
        </>
      )}
    </>
  );
}
