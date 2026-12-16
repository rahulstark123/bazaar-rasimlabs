"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { Empty, PageHeading } from "@/components/app/parts";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { DueBadge, VendorTabs, paths } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { allDues, isOverdue, sumDues, vendorBalance, vendorDues } from "@/lib/inventory/purchases";
import { formatPaise } from "@/lib/money";

const { vendors: text } = appText;
type Filter = keyof typeof text.filters;

export function VendorList() {
  const openForm = useOpenForm();
  const { state } = useStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const dues = allDues(state);
  const late = sumDues(dues.filter(isOverdue));
  const soon = sumDues(dues.filter((due) => due.days !== null && due.days >= 0 && due.days <= 7));

  const productNames = new Map(state.products.map((product) => [product.id, product.name]));
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = state.vendors
    .map((vendor) => {
      const own = vendorDues(state, vendor.id);
      const goods = vendor.productIds.flatMap((id) => productNames.get(id) ?? []);
      const target = [vendor.name, vendor.contact, vendor.city, vendor.phone, ...goods].join(" ").toLowerCase();
      // The most pressing bill: the one that is latest, or due first.
      const first = own.filter((due) => due.days !== null).sort((a, b) => a.days! - b.days!)[0] ?? own[0];
      return { vendor, goods, target, first, balance: vendorBalance(state, vendor.id) };
    })
    .filter(({ target, first, balance }) => words.every((word) => target.includes(word)) && (filter === "all" || (filter === "due" ? balance > 0 : Boolean(first && isOverdue(first)))))
    .sort((a, b) => (a.first?.days ?? Infinity) - (b.first?.days ?? Infinity) || a.vendor.name.localeCompare(b.vendor.name));

  const add = (
    <Button onClick={() => openForm({ kind: "vendor" })} className="h-13 px-6 text-base">
      <Plus aria-hidden="true" />
      {text.add}
    </Button>
  );

  return (
    <>
      <PageHeading title={text.title} action={add} />
      <VendorTabs />
      {state.vendors.length === 0 ? (
        <div className="mt-8">
          <Empty title={text.empty} action={add}>
            {text.emptyText}
          </Empty>
        </div>
      ) : (
        <>
          <section className="mt-8 rounded-3xl bg-cobalt-50 p-5 sm:p-8 dark:bg-card">
            <h2 className="font-medium">{text.toPay}</h2>
            <p className="mt-1 font-display text-6xl leading-none tracking-[-0.03em] tabular-nums text-brand sm:text-7xl">{formatPaise(sumDues(dues))}</p>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 tabular-nums">
              {dues.length === 0 && text.nothingDue}
              {late > 0 && (
                <span className="font-semibold text-red-800 dark:text-red-300">
                  {formatPaise(late)} {text.late}
                </span>
              )}
              {soon > 0 && (
                <span>
                  {formatPaise(soon)} {text.next7}
                </span>
              )}
            </p>
          </section>
          <div className="relative mt-8">
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              aria-label={text.search}
              placeholder={text.search}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-13 w-full rounded-full border border-foreground/45 bg-card pl-12 pr-5 text-base placeholder:text-muted-foreground"
            />
          </div>
          <div role="radiogroup" aria-label={appText.stock.filter} className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(text.filters) as Filter[]).map((value) => (
              <ChoicePill key={value} type="radio" name="vendor-filter" checked={filter === value} onChange={() => setFilter(value)}>
                {text.filters[value]}
              </ChoicePill>
            ))}
          </div>
          {rows.length === 0 ? (
            <div className="mt-8">
              <Empty title={text.none}>{text.noneText}</Empty>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-border border-y border-border">
              {rows.map(({ vendor, goods, first, balance }) => (
                <li key={vendor.id}>
                  <Link href={paths.vendor(vendor.id)} className="group flex items-start justify-between gap-5 py-4.5">
                    <span className="min-w-0">
                      <span className="block text-lg font-medium underline-offset-4 group-hover:underline">{vendor.name}</span>
                      <span className="line-clamp-2 block text-sm text-muted-foreground">{[vendor.city, ...goods].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      {balance === 0 ? (
                        <span className="text-muted-foreground">{text.settled}</span>
                      ) : (
                        <span className="block text-lg font-semibold tabular-nums">{formatPaise(Math.abs(balance))}</span>
                      )}
                      {balance < 0 && <span className="text-sm text-muted-foreground">{text.advance}</span>}
                      {first && <DueBadge days={first.days} />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
