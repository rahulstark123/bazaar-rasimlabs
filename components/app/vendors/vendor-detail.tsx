"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { ProductPicture, sectionTitle } from "@/components/app/parts";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { OrderRow } from "@/components/app/vendors/order-list";
import { PaymentDialog } from "@/components/app/vendors/payment-dialog";
import { BackLink, DueBadge, Missing, ReasonDialog, paths } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { stateName } from "@/lib/gstin";
import { variantName } from "@/lib/inventory/model";
import { cancelPayment, isOpenOrder, lastBought, orderStatus, vendorAccount, vendorDues, type AccountRow } from "@/lib/inventory/purchases";
import { formatDate } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { cn, newTab } from "@/lib/utils";
import { whatsappLink } from "@/lib/whatsapp";

const { detail: text, account: kinds, modes, pay, form, bills, back } = appText.vendors;

function AccountLine({ row, onCancel }: { row: AccountRow; onCancel: (paymentId: string) => void }) {
  const { bill, payment } = row;
  const note = [row.date && formatDate(row.date), payment && modes[payment.mode], payment?.reference].filter(Boolean).join(" · ");
  const title = bill ? `${kinds[bill.kind]} ${bill.number}` : kinds[row.kind];
  return (
    <li className="flex items-start justify-between gap-4 py-3.5">
      <div className="min-w-0">
        {bill ? (
          <Link href={paths.bill(bill.id)} className="font-medium text-brand underline-offset-4 hover:underline">
            {title}
          </Link>
        ) : (
          <p className="font-medium">{title}</p>
        )}
        <p className="text-sm text-muted-foreground">{note}</p>
        {payment && (
          <button type="button" onClick={() => onCancel(payment.id)} className="-ml-2 inline-flex min-h-11 cursor-pointer items-center px-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            {pay.cancel}
            <span className="sr-only">: {formatPaise(payment.amount)}</span>
          </button>
        )}
      </div>
      <div className="shrink-0 text-right tabular-nums">
        <p className={cn("text-lg font-semibold", row.change < 0 && "text-brand")}>
          {row.change > 0 ? "+" : "−"}
          {formatPaise(Math.abs(row.change))}
        </p>
        <p className="text-sm text-muted-foreground">
          {row.balance < 0 ? appText.vendors.advance : text.balance} {formatPaise(Math.abs(row.balance))}
        </p>
      </div>
    </li>
  );
}

export function VendorDetail() {
  const openForm = useOpenForm();
  const { id } = useParams<{ id: string }>();
  const { state, keep, actor } = useStore();
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const vendor = state.vendors.find((item) => item.id === id);
  if (!vendor) return <Missing />;

  const account = vendorAccount(state, vendor.id);
  const balance = account[0]?.balance ?? 0;
  const dues = vendorDues(state, vendor.id);
  const open = state.orders.filter((order) => order.vendorId === vendor.id && isOpenOrder(orderStatus(state, order)));
  const goods = state.products
    .filter((product) => vendor.productIds.includes(product.id))
    .flatMap((product) => product.variants.map((variant) => ({ product, variant, last: lastBought(state, variant.id, vendor.id) })));
  const cancelled = state.payments.filter((payment) => payment.vendorId === vendor.id && payment.cancelled);
  const details: [string, string | undefined][] = [
    [form.contact, vendor.contact],
    [form.phone, vendor.phone],
    [form.address, [vendor.address, vendor.city].filter(Boolean).join(", ")],
    [form.gstin, vendor.gstin],
    [text.state, vendor.gstin && stateName(vendor.gstin)],
    [form.term, vendor.termDays ? `${vendor.termDays} ${form.termDays}` : form.termNow],
    [form.upi, vendor.upi],
    [form.account, vendor.account],
    [form.ifsc, vendor.ifsc],
    [form.note, vendor.note],
  ];

  return (
    <>
      <BackLink href={paths.vendors}>{back}</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="min-w-0">
          <h1 className="wrap-anywhere font-display text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl">{vendor.name}</h1>
          <p className="mt-2 text-muted-foreground">{[vendor.contact, vendor.city].filter(Boolean).join(", ")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {vendor.phone && (
            <>
              <Button asChild variant="outline">
                <a href={`tel:${vendor.phone}`}>
                  <Phone aria-hidden="true" />
                  {text.call}
                </a>
              </Button>
              <Button asChild variant="outline">
                <a href={whatsappLink(vendor.phone)} {...newTab}>
                  <MessageCircle aria-hidden="true" />
                  {text.whatsapp}
                </a>
              </Button>
            </>
          )}
          <Button variant="outline" onClick={() => openForm({ kind: "vendor", id: vendor.id })}>
            {text.edit}
          </Button>
        </div>
      </div>

      <section className="mt-8 rounded-3xl bg-cobalt-50 p-5 sm:p-8 dark:bg-card">
        <h2 className="font-medium">{balance > 0 ? text.owe : balance < 0 ? text.advance : text.settled}</h2>
        <p className="mt-1 font-display text-6xl leading-none tracking-[-0.03em] tabular-nums text-brand sm:text-7xl">{formatPaise(Math.abs(balance))}</p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
          <Button onClick={() => setPaying(true)} className="h-13 px-6 text-base">
            {text.pay}
          </Button>
          <Button variant="outline" onClick={() => openForm({ kind: "purchase", mode: "bill", vendorId: vendor.id })} className="h-13 px-6 text-base">
            {text.bill}
          </Button>
          <Button variant="outline" onClick={() => openForm({ kind: "purchase", mode: "order", vendorId: vendor.id })} className="h-13 px-6 text-base">
            {text.order}
          </Button>
          <Button variant="outline" onClick={() => openForm({ kind: "purchase", mode: "return", vendorId: vendor.id })} className="h-13 px-6 text-base">
            {text.giveBack}
          </Button>
        </div>
      </section>

      {dues.length > 0 && (
        <section className="mt-12">
          <h2 className={sectionTitle}>{text.unpaid}</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {dues.map(({ bill, left, days }) => (
              <li key={bill?.id ?? "opening"} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  {bill ? (
                    <Link href={paths.bill(bill.id)} className="block font-medium text-brand underline-offset-4 hover:underline">
                      {bill.number || bills.noNumber}
                    </Link>
                  ) : (
                    <p className="font-medium">{kinds.opening}</p>
                  )}
                  <div className="mt-1">{bill && <DueBadge days={days} />}</div>
                </div>
                <p className="text-lg font-semibold tabular-nums">{formatPaise(left)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {open.length > 0 && (
        <section className="mt-12">
          <h2 className={sectionTitle}>{text.openOrders}</h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {open.map((order) => (
              <OrderRow key={order.id} order={order} />
            ))}
          </ul>
        </section>
      )}

      <div className="mt-14 grid gap-14 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <section>
          <h2 className={sectionTitle}>{text.account}</h2>
          {account.length === 0 ? (
            <p className="mt-3 text-muted-foreground">{text.accountEmpty}</p>
          ) : (
            <ul className="mt-3 divide-y divide-border border-t border-border">
              {account.map((row) => (
                <AccountLine key={row.id} row={row} onCancel={setCancelling} />
              ))}
            </ul>
          )}
          {cancelled.length > 0 && (
            <>
              <h3 className="mt-8 font-semibold">{text.cancelled}</h3>
              <ul className="mt-2 divide-y divide-border border-t border-border text-muted-foreground">
                {cancelled.map((payment) => (
                  <li key={payment.id} className="flex justify-between gap-4 py-3 text-sm tabular-nums">
                    <span>
                      {formatDate(payment.date)}, {payment.cancelled!.reason}
                    </span>
                    <s>{formatPaise(payment.amount)}</s>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <div className="grid content-start gap-14">
          <section>
            <h2 className={sectionTitle}>{text.goods}</h2>
            {goods.length === 0 ? (
              <p className="mt-3 text-muted-foreground">{text.goodsEmpty}</p>
            ) : (
              <ul className="mt-3 divide-y divide-border border-t border-border">
                {goods.map(({ product, variant, last }) => (
                  <li key={variant.id}>
                    <Link href={`/dashboard/products/${product.id}`} className="group flex items-center gap-4 py-3">
                      <ProductPicture product={product} className="size-11 text-xl" />
                      <span className="min-w-0">
                        <span className="block font-medium underline-offset-4 group-hover:underline">{variantName(product, variant)}</span>
                        <span className="block text-sm tabular-nums text-muted-foreground">{last ? `${text.lastRate} ${formatPaise(last.line.rate)}, ${formatDate(last.bill.date)}` : text.neverBought}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className={sectionTitle}>{text.details}</h2>
            <dl className="mt-3 divide-y divide-border border-t border-border">
              {details
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-6 py-3">
                    <dt className="shrink-0 text-muted-foreground">{label}</dt>
                    <dd className="wrap-anywhere text-right font-medium tabular-nums">{value}</dd>
                  </div>
                ))}
            </dl>
          </section>
        </div>
      </div>
      {paying && <PaymentDialog vendor={vendor} onClose={() => setPaying(false)} />}
      {cancelling && (
        <ReasonDialog title={pay.cancelTitle} lead={pay.cancelText} action={pay.cancelAction} onConfirm={(reason) => keep(cancelPayment(state, cancelling, reason, actor()), pay.cancelDone)} onClose={() => setCancelling(null)} />
      )}
    </>
  );
}
