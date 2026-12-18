"use client";

import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { CustomerForm } from "@/components/app/customers/customer-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/field";
import { appText } from "@/data/content";
import { customerBalance } from "@/lib/inventory/customers";
import { formatPaise } from "@/lib/money";

const { customers: text } = appText;

/** Chooses who pays later, or adds someone new without leaving the bill. */
export function CustomerPicker({ onPick, onClose }: { onPick: (customerId: string) => void; onClose: () => void }) {
  const { state } = useStore();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = state.customers.filter(({ name, phone, address }) => words.every((word) => `${name} ${phone} ${address}`.toLowerCase().includes(word)));
  // The typed name is carried over, so it is not typed twice.
  if (adding) return <CustomerForm startName={/^[\d\s+]*$/.test(search) ? "" : search.trim()} onSaved={onPick} onClose={() => setAdding(false)} />;
  return (
    <Dialog title={text.pick.title} onClose={onClose}>
      {state.customers.length > 0 && (
        <div className="relative mt-5">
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
      )}
      <Button variant="secondary" onClick={() => setAdding(true)} className="mt-3 h-13 w-full text-base">
        <Plus aria-hidden="true" />
        {text.pick.new}
      </Button>
      {found.length > 0 ? (
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {found.map((customer) => {
            const balance = customerBalance(state, customer.id);
            return (
              <li key={customer.id}>
                <button type="button" onClick={() => onPick(customer.id)} className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-3 text-left hover:bg-foreground/[0.03]">
                  <span className="min-w-0">
                    <span className="wrap-anywhere block font-medium">{customer.name}</span>
                    <span className="wrap-anywhere block text-sm tabular-nums text-muted-foreground">{[customer.phone, customer.address].filter(Boolean).join(" · ")}</span>
                  </span>
                  {balance > 0 && (
                    <span className="shrink-0 text-sm tabular-nums">
                      {text.pick.owes} <strong className="font-semibold">{formatPaise(balance)}</strong>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-5 text-pretty text-muted-foreground">{state.customers.length ? `${text.none}. ${text.noneText}` : text.emptyText}</p>
      )}
    </Dialog>
  );
}
