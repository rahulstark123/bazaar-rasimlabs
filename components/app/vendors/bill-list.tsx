"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Empty, PageHeading } from "@/components/app/parts";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { Badge, VendorTabs, paths } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { ALL } from "@/lib/inventory/model";
import { allDues, billStatus, type BillStatus } from "@/lib/inventory/purchases";
import { formatDate } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { bills: text, title } = appText.vendors;
const TONE = { cancelled: "quiet", return: "active", paid: "quiet", overdue: "alert", partly: "wait", unpaid: "wait" } as const;
const SHOWS: Record<keyof typeof text.filters, BillStatus[] | null> = { all: null, unpaid: ["overdue", "partly", "unpaid"], late: ["overdue"], returns: ["return"] };

export const BillBadge = ({ status }: { status: BillStatus }) => <Badge tone={TONE[status]}>{text.status[status]}</Badge>;

export function BillList() {
  const openForm = useOpenForm();
  const { state, scope } = useStore();
  const [filter, setFilter] = useState<keyof typeof text.filters>("all");
  const dues = allDues(state);
  const rows = state.bills
    .filter((bill) => scope === ALL || bill.shopId === scope)
    .map((bill) => ({ bill, ...billStatus(bill, dues) }))
    .filter(({ status }) => !SHOWS[filter] || SHOWS[filter].includes(status))
    .sort((a, b) => b.bill.date.localeCompare(a.bill.date) || b.bill.at.localeCompare(a.bill.at));

  return (
    <>
      <PageHeading
        title={title}
        action={
          <Button onClick={() => openForm({ kind: "purchase", mode: "bill" })} className="h-13 px-6 text-base">
            <Plus aria-hidden="true" />
            {text.add}
          </Button>
        }
      />
      <VendorTabs />
      <div role="radiogroup" aria-label={appText.stock.filter} className="mt-6 flex flex-wrap gap-2">
        {(Object.keys(text.filters) as (keyof typeof text.filters)[]).map((value) => (
          <ChoicePill key={value} type="radio" name="bill-filter" checked={filter === value} onChange={() => setFilter(value)}>
            {text.filters[value]}
          </ChoicePill>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="mt-8">
          <Empty title={text.empty}>{text.emptyText}</Empty>
        </div>
      ) : (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {rows.map(({ bill, status, left }) => (
            <li key={bill.id}>
              <Link href={paths.bill(bill.id)} className="group flex items-start justify-between gap-5 py-4">
                <span className="min-w-0">
                  <span className="block font-medium underline-offset-4 group-hover:underline">{state.vendors.find((vendor) => vendor.id === bill.vendorId)?.name}</span>
                  <span className="block text-sm tabular-nums text-muted-foreground">
                    {[bill.number || text.noNumber, formatDate(bill.date), scope === ALL && state.shops.find((shop) => shop.id === bill.shopId)?.name].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={cn("block text-lg font-semibold tabular-nums", status === "cancelled" && "text-muted-foreground line-through")}>{formatPaise(bill.total)}</span>
                  <BillBadge status={status} />
                  {status !== "unpaid" && left > 0 && (
                    <span className="mt-1 block text-sm tabular-nums text-muted-foreground">
                      {text.left} {formatPaise(left)}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
