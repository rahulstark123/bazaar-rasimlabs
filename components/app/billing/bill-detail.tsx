"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { MessageCircle, Printer } from "lucide-react";
import { BILLS, SaleSums, billMessage, billOf } from "@/components/app/billing/bill-parts";
import { ReturnDialog } from "@/components/app/billing/return-dialog";
import { customerPath } from "@/components/app/customers/customer-parts";
import { BillDialog } from "@/components/app/orders/bill-dialog";
import { Empty, sectionTitle } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { BackLink, Badge } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { creditOf } from "@/lib/inventory/model";
import { formatQuantity } from "@/lib/inventory/quantity";
import { leftOn, returnsOf } from "@/lib/inventory/sales";
import { formatDate, formatTime } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { whatsappLink } from "@/lib/whatsapp";

const { bills: text } = appText.billing;

export function BillDetail() {
  const { id } = useParams<{ id: string }>();
  const { state, business } = useStore();
  const [open, setOpen] = useState<"print" | "return" | "cancel" | null>(null);
  const sale = state.sales.find((item) => item.id === id && !item.returnOf);
  if (!sale) {
    return (
      <>
        <BackLink href={BILLS}>{text.back}</BackLink>
        <Empty title={text.missing}>{text.missingText}</Empty>
      </>
    );
  }
  const customer = state.customers.find((item) => item.id === sale.customerId);
  const order = state.webOrders.find((item) => item.id === sale.orderId);
  const returns = returnsOf(state, sale.id);
  const canReturn = !sale.cancelled && leftOn(state, sale).some((row) => row.quantity > 0);
  const close = () => setOpen(null);

  return (
    <>
      <BackLink href={BILLS}>{text.back}</BackLink>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-display text-[2.5rem] leading-none tracking-[-0.02em] tabular-nums sm:text-6xl">
          {text.one} {sale.number}
        </h1>
        {sale.cancelled ? <Badge tone="alert">{text.cancelled}</Badge> : returns.length > 0 && <Badge tone="wait">{canReturn ? text.partly : text.allBack}</Badge>}
      </div>
      <p className="mt-3 tabular-nums text-muted-foreground">
        {formatDate(sale.at)}, {formatTime(sale.at)} · {state.shops.find((shop) => shop.id === sale.shopId)?.name} · {text.by} {sale.by}
      </p>
      {sale.cancelled && (
        <p className="wrap-anywhere mt-3">
          {text.cancelled} {formatDate(sale.cancelled.at)}, {text.by} {sale.cancelled.by}
          {sale.cancelled.reason && `: ${sale.cancelled.reason}`}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => setOpen("print")} className="h-13 px-6 text-base">
          <Printer aria-hidden="true" />
          {text.print}
        </Button>
        {!sale.cancelled && (
          <Button asChild variant="outline" className="h-13 px-6 text-base">
            <a href={whatsappLink(customer?.phone ?? order?.phone ?? "", billMessage(business, sale, customer?.name ?? order?.name ?? ""))} target="_blank" rel="noreferrer">
              <MessageCircle aria-hidden="true" />
              {text.whatsapp}
            </a>
          </Button>
        )}
      </div>

      <div className="mt-9 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0">
          <h2 className={sectionTitle}>{text.items}</h2>
          <div className="mt-3">
            <SaleSums sale={sale} />
          </div>
        </section>
        <div className="grid gap-9">
          {(customer || order) && (
            <section>
              <h2 className={sectionTitle}>{text.customer}</h2>
              <p className="wrap-anywhere mt-2 text-lg font-medium">{customer ? customer.name : order?.name}</p>
              <Link href={customer ? customerPath(customer.id) : `/dashboard/orders/${order!.id}`} className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
                {customer ? appText.customers.account : text.seeOrder}
              </Link>
            </section>
          )}
          {returns.length > 0 && (
            <section>
              <h2 className={sectionTitle}>{text.returns}</h2>
              <ul className="mt-2 divide-y divide-border border-y border-border">
                {returns.map((item) => {
                  const given = -item.paid.cash - item.paid.upi;
                  return (
                    <li key={item.id} className="py-3.5 tabular-nums">
                      <p className="font-medium">{item.lines.map((line) => `${line.name} × ${formatQuantity(Math.abs(line.quantity))}`).join(", ")}</p>
                      <p className="wrap-anywhere text-sm text-muted-foreground">{[item.number, `${formatDate(item.at)}, ${formatTime(item.at)}`, item.reason].filter(Boolean).join(" · ")}</p>
                      {given > 0 && (
                        <p className="mt-1">
                          <strong className="font-semibold">{formatPaise(given)}</strong> {text.givenBack} ({text.parts[item.paid.cash ? "cash" : "upi"]})
                        </p>
                      )}
                      {creditOf(item) < 0 && (
                        <p className="mt-1">
                          <strong className="font-semibold">{formatPaise(-creditOf(item))}</strong> {text.offCredit}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {canReturn && (
            <div className="flex flex-wrap gap-3 lg:flex-col">
              <Button variant="secondary" onClick={() => setOpen("return")} className="h-13 flex-1 text-base lg:flex-none">
                {text.return}
              </Button>
              <Button variant="ghost" onClick={() => setOpen("cancel")} className="h-13 flex-1 text-base text-red-700 hover:text-red-800 lg:flex-none dark:text-red-300 dark:hover:text-red-200">
                {text.cancel}
              </Button>
            </div>
          )}
        </div>
      </div>
      {open === "print" && <BillDialog bill={billOf(state, sale)} onClose={close} />}
      {(open === "return" || open === "cancel") && <ReturnDialog sale={sale} cancel={open === "cancel"} onClose={close} />}
    </>
  );
}
