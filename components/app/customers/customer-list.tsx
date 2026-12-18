"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { customerPath, sinceWords } from "@/components/app/customers/customer-parts";
import { useOpenForm } from "@/components/app/open-form";
import { Empty, PageHeading } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { customerBalance, moneyToCollect, owedSince } from "@/lib/inventory/customers";
import { formatPaise } from "@/lib/money";

const { customers: text } = appText;
type Filter = keyof typeof text.filters;

export function CustomerList() {
  const openForm = useOpenForm();
  const { state } = useStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const collect = moneyToCollect(state);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = state.customers
    .map((customer) => ({ customer, balance: customerBalance(state, customer.id), since: owedSince(state, customer.id) }))
    .filter(({ customer, balance }) => words.every((word) => `${customer.name} ${customer.phone} ${customer.address}`.toLowerCase().includes(word)) && (filter === "all" || (filter === "owes" ? balance > 0 : balance < 0)))
    // Whoever owes the most comes first.
    .sort((a, b) => b.balance - a.balance || a.customer.name.localeCompare(b.customer.name));
  const add = (
    <Button onClick={() => openForm({ kind: "customer" })} className="h-13 px-6 text-base">
      <Plus aria-hidden="true" />
      {text.add}
    </Button>
  );

  return (
    <>
      <PageHeading title={text.title} lead={text.lead} action={add} />
      {state.customers.length === 0 ? (
        <div className="mt-8">
          <Empty title={text.empty} action={add}>
            {text.emptyText}
          </Empty>
        </div>
      ) : (
        <>
          <section className="mt-8 rounded-3xl bg-cobalt-50 p-5 sm:p-8 dark:bg-card">
            <h2 className="font-medium">{text.toCollect}</h2>
            <p className="mt-1 font-display text-6xl leading-none tracking-[-0.03em] tabular-nums text-brand sm:text-7xl">{formatPaise(collect.total)}</p>
            <p className="mt-4 tabular-nums">{collect.people ? `${text.from} ${collect.people} ${collect.people === 1 ? text.person : text.people}` : text.nothing}</p>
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
              <ChoicePill key={value} type="radio" name="customer-filter" checked={filter === value} onChange={() => setFilter(value)}>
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
              {rows.map(({ customer, balance, since }) => (
                <li key={customer.id}>
                  <Link href={customerPath(customer.id)} className="group flex items-start justify-between gap-5 py-4.5">
                    <span className="min-w-0">
                      <span className="wrap-anywhere block text-lg font-medium underline-offset-4 group-hover:underline">{customer.name}</span>
                      <span className="wrap-anywhere block text-sm tabular-nums text-muted-foreground">{[customer.phone, customer.address].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="shrink-0 text-right tabular-nums">
                      {balance === 0 ? <span className="text-muted-foreground">{text.settled}</span> : <span className="block text-lg font-semibold">{formatPaise(Math.abs(balance))}</span>}
                      {balance < 0 && <span className="text-sm text-muted-foreground">{text.ahead}</span>}
                      {since !== null && <span className="text-sm text-muted-foreground">{sinceWords(since)}</span>}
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
