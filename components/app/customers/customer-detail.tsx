"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { billPath } from "@/components/app/billing/bill-parts";
import { DeleteCustomer, TakePayment } from "@/components/app/customers/customer-dialogs";
import { CUSTOMERS, reminderLink, sinceWords } from "@/components/app/customers/customer-parts";
import { useOpenForm } from "@/components/app/open-form";
import { Empty, sectionTitle } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { BackLink, ReasonDialog } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { customerAccount, customerBalance, owedSince, type CustomerPayment, type CustomerRow } from "@/lib/inventory/customers";
import { formatDate, formatTime } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { customers: text, billing } = appText;

function AccountRow({ row, onUndo }: { row: CustomerRow; onUndo: (payment: CustomerPayment) => void }) {
  const { sale, payment, change, balance } = row;
  const undone = Boolean(payment?.cancelled);
  const words = `${text.rows[row.kind]} ${sale?.number ?? ""}`.trim();
  const facts = [row.at && `${formatDate(row.at)}, ${formatTime(row.at)}`, sale && `${billing.bills.total} ${formatPaise(sale.total)}`, payment && billing.bills.parts[payment.mode], payment?.note, payment?.cancelled?.reason];
  return (
    <li className="flex items-start justify-between gap-5 py-4">
      <div className="min-w-0">
        <p className={cn("font-medium", undone && "text-muted-foreground line-through")}>
          {sale ? (
            <Link href={billPath(sale.returnOf ?? sale.id)} className="underline-offset-4 hover:underline">
              {words}
            </Link>
          ) : (
            words
          )}
        </p>
        <p className="wrap-anywhere text-sm tabular-nums text-muted-foreground">{facts.filter(Boolean).join(" · ")}</p>
        {payment && !undone && (
          <button type="button" onClick={() => onUndo(payment)} className="min-h-11 cursor-pointer text-sm font-medium underline underline-offset-4">
            {text.undo}
            <span className="sr-only"> {formatPaise(payment.amount)}</span>
          </button>
        )}
      </div>
      <p className="shrink-0 text-right tabular-nums">
        <span className={cn("block font-semibold", undone && "font-normal text-muted-foreground line-through")}>
          {payment ? formatPaise(-payment.amount) : change === 0 ? text.fullyPaid : `${change > 0 ? "+" : ""}${formatPaise(change)}`}
        </span>
        <span className="block text-sm text-muted-foreground">
          {balance < 0 ? text.aheadLong : text.left} {formatPaise(Math.abs(balance))}
        </span>
      </p>
    </li>
  );
}

export function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const openForm = useOpenForm();
  const { state, business, shopId, keep } = useStore();
  const [open, setOpen] = useState<"take" | "delete" | null>(null);
  const [undoing, setUndoing] = useState<CustomerPayment | null>(null);
  const customer = state.customers.find((item) => item.id === id);
  if (!customer) {
    return (
      <>
        <BackLink href={CUSTOMERS}>{text.back}</BackLink>
        <Empty title={text.missing}>{text.missingText}</Empty>
      </>
    );
  }
  const balance = customerBalance(state, customer.id);
  const since = owedSince(state, customer.id);
  const account = customerAccount(state, customer.id);

  return (
    <>
      <BackLink href={CUSTOMERS}>{text.back}</BackLink>
      <h1 className="wrap-anywhere font-display text-[2.5rem] leading-none tracking-[-0.02em] sm:text-6xl">{customer.name}</h1>
      <p className="wrap-anywhere mt-3 tabular-nums text-muted-foreground">{[customer.phone, customer.address, customer.note].filter(Boolean).join(" · ")}</p>

      <section className="mt-7 rounded-3xl bg-cobalt-50 p-5 sm:p-8 dark:bg-card">
        <h2 className="font-medium">{balance < 0 ? text.aheadLong : text.owes}</h2>
        <p className="mt-1 font-display text-6xl leading-none tracking-[-0.03em] tabular-nums text-brand sm:text-7xl">{formatPaise(Math.abs(balance))}</p>
        {since !== null && <p className="mt-3 tabular-nums">{sinceWords(since)}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => setOpen("take")} className="h-13 px-7 text-base">
            {text.take}
          </Button>
          {balance > 0 && (
            <Button asChild variant="outline" className="h-13 px-6 text-base">
              <a href={reminderLink(state, business, customer, balance, shopId)} target="_blank" rel="noreferrer">
                <MessageCircle aria-hidden="true" />
                {text.remind}
              </a>
            </Button>
          )}
          {customer.phone && (
            <Button asChild variant="outline" className="h-13 px-6 text-base">
              <a href={`tel:${customer.phone}`}>
                <Phone aria-hidden="true" />
                {text.call}
              </a>
            </Button>
          )}
        </div>
      </section>

      <section className="mt-11">
        <h2 className={sectionTitle}>{text.account}</h2>
        {account.length === 0 ? (
          <p className="mt-2 text-muted-foreground">{text.accountEmpty}</p>
        ) : (
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {account.map((row) => (
              <AccountRow key={row.id} row={row} onUndo={setUndoing} />
            ))}
          </ul>
        )}
      </section>
      <div className="-ml-4 mt-6 flex gap-1">
        <Button variant="ghost" onClick={() => openForm({ kind: "customer", id: customer.id })} className="px-4">
          {text.edit}
        </Button>
        <Button variant="ghost" onClick={() => setOpen("delete")} className="px-4 text-red-700 hover:text-red-800 dark:text-red-300 dark:hover:text-red-200">
          {text.delete}
        </Button>
      </div>
      {open === "take" && <TakePayment customer={customer} onClose={() => setOpen(null)} />}
      {open === "delete" && <DeleteCustomer customer={customer} onDeleted={() => router.push(CUSTOMERS)} onClose={() => setOpen(null)} />}
      {undoing && (
        <ReasonDialog
          title={text.undoTitle}
          lead={text.undoLead}
          action={text.undoAction}
          reasons={text.undoReasons}
          onConfirm={(reason) => keep("cancelTaken", { paymentId: undoing.id, reason }, text.undone)}
          onClose={() => setUndoing(null)}
        />
      )}
    </>
  );
}
