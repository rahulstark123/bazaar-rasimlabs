"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { amount, sectionTitle } from "@/components/app/parts";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { OrderBadge } from "@/components/app/vendors/order-list";
import { BackLink, Missing, ReasonDialog, paths } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { findVariant, variantName } from "@/lib/inventory/model";
import { orderStatus, receivedOn } from "@/lib/inventory/purchases";
import { formatQuantity } from "@/lib/inventory/quantity";
import { formatDate } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { newTab } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";

const { orders: text, bills } = appText.vendors;

export function OrderDetail() {
  const openForm = useOpenForm();
  const { id } = useParams<{ id: string }>();
  const { state, business, keep, keepOrSay } = useStore();
  const [asking, setAsking] = useState<"cancelled" | "closed" | null>(null);
  const order = state.orders.find((item) => item.id === id);
  const vendor = state.vendors.find((item) => item.id === order?.vendorId);
  const shop = state.shops.find((item) => item.id === order?.shopId);
  if (!order || !vendor || !shop) return <Missing />;

  const status = orderStatus(state, order);
  const received = receivedOn(state, order.id);
  const lines = order.lines.flatMap((line) => {
    const found = findVariant(state.products, line.variantId);
    return found ? [{ ...line, name: variantName(found.product, found.variant), unit: found.product.unit, got: received.get(line.variantId) ?? 0 }] : [];
  });
  const showReceived = received.size > 0;
  const linked = state.bills.filter((bill) => bill.orderId === order.id);

  // Rates are left out on purpose: the owner may not want to share what they expect to pay.
  const message = [
    `${order.number} ${text.message.from} ${business}`,
    "",
    ...lines.map((line, index) => `${index + 1}. ${line.name}: ${amount(line.quantity, line.unit)}`),
    "",
    `${text.message.to} ${shop.name}, ${shop.city}`,
    order.expected && `${text.message.deliver} ${formatDate(order.expected)}`,
    order.note,
  ]
    .filter((part) => part !== null)
    .join("\n")
    .trim();
  const markOrdered = () => {
    if (status === "draft") void keepOrSay("moveOrder", { orderId: order.id, stage: "ordered", reason: "" }, text.nowOrdered);
  };

  return (
    <>
      <BackLink href={paths.orders}>{text.back}</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl">{order.number}</h1>
          <p className="mt-2 text-lg">
            <Link href={paths.vendor(vendor.id)} className="font-medium text-brand underline-offset-4 hover:underline">
              {vendor.name}
            </Link>
          </p>
          <p className="text-muted-foreground">
            {[shop.name, formatDate(order.at), order.expected && `${text.needed} ${formatDate(order.expected)}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <OrderBadge status={status} />
      </div>

      {(status === "cancelled" || status === "closed") && (
        <p className="mt-6 rounded-2xl bg-secondary p-4 text-secondary-foreground">
          {status === "closed" && text.closed} {order.reason}
        </p>
      )}

      <div className="mt-7 grid gap-3 sm:flex sm:flex-wrap">
        {(status === "ordered" || status === "partly") && (
          <Button onClick={() => openForm({ kind: "purchase", mode: "bill", orderId: order.id })} className="h-13 px-7 text-base">
            {text.receive}
          </Button>
        )}
        {(status === "draft" || status === "ordered") && (
          <Button asChild variant={status === "draft" ? "default" : "outline"} className="h-13 px-6 text-base">
            {/* Without a number WhatsApp asks who to send it to. */}
            <a href={whatsappLink(vendor.phone, message)} onClick={markOrdered} {...newTab}>
              <MessageCircle aria-hidden="true" />
              {status === "draft" ? text.send : text.sendAgain}
            </a>
          </Button>
        )}
        {status === "draft" && (
          <>
            <Button variant="outline" onClick={markOrdered} className="h-13 px-6 text-base">
              {text.markOrdered}
            </Button>
            <Button variant="outline" onClick={() => openForm({ kind: "purchase", mode: "order", orderId: order.id })} className="h-13 px-6 text-base">
              {text.edit}
            </Button>
          </>
        )}
        {(status === "draft" || status === "ordered") && (
          <Button variant="ghost" onClick={() => setAsking("cancelled")} className="h-13 px-6 text-base">
            {text.cancel}
          </Button>
        )}
        {status === "partly" && (
          <Button variant="outline" onClick={() => setAsking("closed")} className="h-13 px-6 text-base">
            {text.close}
          </Button>
        )}
      </div>

      <section tabIndex={0} aria-label={appText.vendors.purchase.goods} className="mt-10 overflow-x-auto">
        <table className="w-full text-left tabular-nums">
          <thead>
            <tr className="border-b-2 border-foreground text-sm">
              <th scope="col" className="py-2.5 pr-3 font-semibold">{text.product}</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold last:pr-0">{text.ordered}</th>
              {showReceived && (
                <>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">{text.received}</th>
                  <th scope="col" className="py-2.5 pl-3 text-right font-semibold">{text.left}</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lines.map((line) => (
              <tr key={line.variantId}>
                <th scope="row" className="py-3.5 pr-3 font-medium">
                  {line.name}
                  <span className="block text-sm font-normal text-muted-foreground">
                    {[line.rate !== null && `${bills.rate} ${formatPaise(line.rate)}`, showReceived && appText.unitsMany[line.unit]].filter(Boolean).join(", ")}
                  </span>
                </th>
                <td className="px-3 py-3.5 text-right font-semibold last:pr-0">{showReceived ? formatQuantity(line.quantity) : amount(line.quantity, line.unit)}</td>
                {showReceived && (
                  <>
                    <td className="px-3 py-3.5 text-right">{formatQuantity(line.got)}</td>
                    <td className="py-3.5 pl-3 text-right font-semibold">{formatQuantity(Math.max(line.quantity - line.got, 0))}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {order.note && <p className="mt-5 text-muted-foreground">{order.note}</p>}

      {linked.length > 0 && (
        <section className="mt-12">
          <h2 className={sectionTitle}>{text.bills}</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {linked.map((bill) => (
              <li key={bill.id}>
                <Link href={paths.bill(bill.id)} className="flex min-h-14 items-center justify-between gap-4 tabular-nums">
                  <span className="font-medium text-brand">
                    {bill.number || bills.noNumber}, {formatDate(bill.date)}
                  </span>
                  <span className={bill.cancelled ? "text-muted-foreground line-through" : "font-semibold"}>{formatPaise(bill.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {asking && (
        <ReasonDialog
          title={asking === "closed" ? `${text.close}?` : text.cancelTitle}
          lead={asking === "closed" ? text.closed : text.cancelText}
          action={asking === "closed" ? text.close : text.cancel}
          onConfirm={(reason) => keep("moveOrder", { orderId: order.id, stage: asking, reason }, asking === "closed" ? text.closeDone : text.cancelDone)}
          onClose={() => setAsking(null)}
        />
      )}
    </>
  );
}
