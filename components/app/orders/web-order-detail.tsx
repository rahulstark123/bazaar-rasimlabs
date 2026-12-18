"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { MessageCircle, Phone, Printer } from "lucide-react";
import { BillDialog } from "@/components/app/orders/bill-dialog";
import { Ago, OrderActions, WebOrderBadge, lineAmount, statusWords } from "@/components/app/orders/order-parts";
import { Empty, sectionTitle } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { BackLink } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { stockIn } from "@/lib/inventory/model";
import { formatDate, formatTime } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { isOpenWebOrder } from "@/lib/online/orders";
import { cn, newTab } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";

const { webOrders: text } = appText;
const { tell } = text;

export function WebOrderDetail() {
  const { id } = useParams<{ id: string }>();
  const { state, index, business } = useStore();
  const [printing, setPrinting] = useState(false);
  const order = state.webOrders.find((item) => item.id === id);
  const shop = state.shops.find((item) => item.id === order?.shopId);
  if (!order || !shop) {
    return (
      <>
        <BackLink href="/dashboard/orders">{text.back}</BackLink>
        <Empty title={text.missing}>{text.emptyText}</Empty>
      </>
    );
  }

  const open = isOpenWebOrder(order);
  const news = order.status === "ready" ? tell.ready[order.way] : tell[order.status];
  // Only the order number goes into the link. The customer's name and address stay here.
  const message = [`${tell.hello}, ${tell.order} ${order.number} ${tell.from} ${business} ${news}${order.reason && ` ${order.reason}`}`, open && `${tell.total}: ${formatPaise(order.total)}`].filter(Boolean).join("\n");

  return (
    <>
      <BackLink href="/dashboard/orders">{text.back}</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl">{order.number}</h1>
          <p className="mt-2 tabular-nums text-muted-foreground">
            {text.ways[order.way]} · {shop.name} · <Ago at={order.at} />
          </p>
        </div>
        <WebOrderBadge order={order} />
      </div>
      {order.reason && <p className="mt-6 rounded-2xl bg-secondary p-4 text-secondary-foreground">{order.reason}</p>}
      {open && (
        <div className="mt-7">
          <OrderActions order={order} full />
        </div>
      )}

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section>
          <h2 className={sectionTitle}>{text.goods}</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border tabular-nums">
            {order.lines.map((line) => {
              const left = stockIn(index, state.shops, line.variantId, order.shopId);
              return (
                <li key={line.variantId} className="flex items-start justify-between gap-5 py-3.5">
                  <div className="min-w-0">
                    <p className="text-lg font-medium leading-snug">{line.name}</p>
                    <p className="font-semibold text-brand">{lineAmount(state, line)}</p>
                    {open && left < line.quantity && (
                      <p className="text-sm font-medium text-red-700 dark:text-red-300">
                        {text.short} {lineAmount(state, { ...line, quantity: left })}
                      </p>
                    )}
                  </div>
                  <p className="pt-0.5 font-medium">{formatPaise(line.total)}</p>
                </li>
              );
            })}
            {order.way === "delivery" && (
              <li className="flex justify-between gap-5 py-3.5">
                <span className="text-muted-foreground">{text.delivery}</span>
                <span className="font-medium">{order.fee ? formatPaise(order.fee) : text.free}</span>
              </li>
            )}
          </ul>
          <div className="flex items-end justify-between gap-5 py-5">
            <p>
              <span className="block font-medium">{order.paid ? text.paid : open ? text.collect : text.total}</span>
              <span className={cn("text-sm", order.paid ? "font-medium text-brand" : "text-muted-foreground")}>{text.pays[order.payment]}</span>
            </p>
            <p className="font-display text-5xl leading-none tabular-nums">{formatPaise(order.total)}</p>
          </div>
          {order.status !== "new" && order.status !== "rejected" && order.status !== "cancelled" && (
            <Button variant="outline" onClick={() => setPrinting(true)} className="h-13 px-6 text-base">
              <Printer aria-hidden="true" />
              {text.print}
            </Button>
          )}
        </section>

        <div className="grid gap-10">
          <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-sm text-muted-foreground">{text.customer}</h2>
            <p className="wrap-anywhere mt-1 text-2xl font-semibold leading-tight">{order.name}</p>
            <p className="mt-1 tabular-nums">{order.phone.replace("+91", "+91 ")}</p>
            {order.address && <p className="wrap-anywhere mt-3 text-pretty">{order.address}</p>}
            {order.note && (
              <p className="wrap-anywhere mt-4 rounded-2xl bg-sand-200 p-4 text-pretty text-cobalt-950">
                <span className="block text-sm">{text.note}</span>
                <span className="font-medium">{order.note}</span>
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button asChild variant="outline" className="h-13 px-3 text-base">
                <a href={`tel:${order.phone}`}>
                  <Phone aria-hidden="true" />
                  {text.call}
                </a>
              </Button>
              <Button asChild variant="outline" className="h-13 px-3 text-base">
                <a href={whatsappLink(order.phone, message)} {...newTab}>
                  <MessageCircle aria-hidden="true" />
                  {text.whatsapp}
                </a>
              </Button>
            </div>
          </section>
          <section>
            <h2 className="text-lg font-semibold">{text.history}</h2>
            <ol className="mt-3 grid gap-4 border-l-2 border-border pl-5">
              {order.steps.map((step, position) => (
                <li key={position} className="relative">
                  <span aria-hidden="true" className={cn("absolute -left-[1.6875rem] top-1.5 size-3 rounded-full", position === order.steps.length - 1 ? "bg-brand" : "bg-border")} />
                  <p className="font-medium">{statusWords(step.status, order.way)}</p>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    {step.by || text.byCustomer} · {formatDate(step.at)}, {formatTime(step.at)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
      {printing && <BillDialog bill={order} onClose={() => setPrinting(false)} />}
    </>
  );
}
