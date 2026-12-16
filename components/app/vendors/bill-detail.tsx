"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { BillBadge } from "@/components/app/vendors/bill-list";
import { PaymentDialog } from "@/components/app/vendors/payment-dialog";
import { BackLink, DueBadge, Missing, ReasonDialog, paths } from "@/components/app/vendors/vendor-parts";
import { Button } from "@/components/ui/button";
import { appText } from "@/data/content";
import { stateCode } from "@/lib/gstin";
import { findVariant } from "@/lib/inventory/model";
import { billStatus, cancelBill, vendorDues } from "@/lib/inventory/purchases";
import { formatQuantity } from "@/lib/inventory/quantity";
import { SAMPLE_STATE_CODE } from "@/lib/inventory/sample";
import { formatDate } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";

const { bills: text, purchase, detail } = appText.vendors;

export function BillDetail() {
  const { id } = useParams<{ id: string }>();
  const { state, keep, actor } = useStore();
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const bill = state.bills.find((item) => item.id === id);
  const vendor = state.vendors.find((item) => item.id === bill?.vendorId);
  if (!bill || !vendor) return <Missing />;

  const dues = vendorDues(state, vendor.id);
  const { status, left } = billStatus(bill, dues);
  const days = dues.find((due) => due.bill?.id === bill.id)?.days;
  const shop = state.shops.find((item) => item.id === bill.shopId);
  const order = state.orders.find((item) => item.id === bill.orderId);
  const taxable = bill.lines.reduce((sum, line) => sum + line.taxable, 0);
  const tax = bill.lines.reduce((sum, line) => sum + line.tax, 0);
  // Inside one state GST is shared as CGST and SGST. Between states it is IGST.
  const sameState = !vendor.gstin || stateCode(vendor.gstin) === SAMPLE_STATE_CODE;
  const half = Math.floor(tax / 2);
  const sums: [string, number][] = [
    [purchase.subtotal, taxable],
    ...((sameState ? [[purchase.cgst, half], [purchase.sgst, tax - half]] : [[purchase.igst, tax]]) as [string, number][]),
    [purchase.charges, bill.charges],
    [purchase.billDiscount, -bill.discount],
    [purchase.roundOff, bill.roundOff],
  ];

  return (
    <>
      <BackLink href={paths.bills}>{text.back}</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="wrap-anywhere font-display text-4xl leading-[1.05] tracking-[-0.02em] sm:text-5xl">{bill.number || (bill.kind === "return" ? text.returnTitle : text.noNumber)}</h1>
          <p className="mt-2 text-lg">
            <Link href={paths.vendor(vendor.id)} className="font-medium text-brand underline-offset-4 hover:underline">
              {vendor.name}
            </Link>
          </p>
          <p className="text-muted-foreground">
            {[formatDate(bill.date), shop?.name, `${text.addedBy} ${bill.by}`].join(" · ")}
            {order && (
              <>
                {" · "}
                <Link href={paths.order(order.id)} className="text-brand underline-offset-4 hover:underline">
                  {order.number}
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BillBadge status={status} />
          {days !== undefined && <DueBadge days={days} />}
        </div>
      </div>

      {bill.cancelled && (
        <p className="mt-6 rounded-2xl bg-secondary p-4 text-secondary-foreground">
          {text.cancelledBecause} {bill.cancelled.reason}. {formatDate(bill.cancelled.at)}, {bill.cancelled.by}
        </p>
      )}
      {left > 0 && (
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-cobalt-50 p-5 sm:p-7 dark:bg-card">
          <div>
            <p className="font-medium">{text.left}</p>
            <p className="font-display text-5xl leading-none tabular-nums text-brand">{formatPaise(left)}</p>
          </div>
          <Button onClick={() => setPaying(true)} className="h-13 px-7 text-base">
            {detail.pay}
          </Button>
        </div>
      )}

      {bill.lines.length === 0 ? (
        <p className="mt-9 text-muted-foreground">{text.only}</p>
      ) : (
        <ul className="mt-9 divide-y divide-border border-t-2 border-foreground">
          {bill.lines.map((line) => {
            const unit = findVariant(state.products, line.variantId)?.product.unit ?? "piece";
            const notes = [
              `${amount(line.quantity, unit)} × ${formatPaise(line.rate)}`,
              line.free > 0 && `${formatQuantity(line.free)} ${text.free}`,
              line.discount > 0 && `${line.discount / 100}% ${purchase.off}`,
              line.tax > 0 && `${purchase.lineGst} ${line.gst}%`,
            ];
            return (
              <li key={line.variantId} className="flex items-start justify-between gap-5 py-3.5 tabular-nums">
                <div>
                  <p className="font-medium">{line.name}</p>
                  <p className="text-sm text-muted-foreground">{notes.filter(Boolean).join(" · ")}</p>
                </div>
                <p className="shrink-0 font-semibold">{formatPaise(line.total)}</p>
              </li>
            );
          })}
        </ul>
      )}

      <dl className="ml-auto max-w-sm border-t border-border pt-4 tabular-nums">
        {bill.lines.length > 0 &&
          sums
            .filter(([, value]) => value !== 0)
            .map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-1.5">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{formatPaise(value)}</dd>
              </div>
            ))}
        <div className="flex items-baseline justify-between gap-6 pt-2">
          <dt className="font-medium">{purchase.total}</dt>
          <dd className="font-display text-4xl">{formatPaise(bill.total)}</dd>
        </div>
      </dl>

      {bill.note && <p className="mt-8">{bill.note}</p>}
      {bill.photo && (
        <div className="relative mt-8 h-[32rem] overflow-hidden rounded-2xl border border-border bg-card">
          <Image src={bill.photo} alt={purchase.photoAlt} fill unoptimized className="object-contain" />
        </div>
      )}
      {!bill.cancelled && (
        <div className="mt-12 border-t border-border pt-6">
          <p className="max-w-xl text-sm text-muted-foreground">{text.fixed}</p>
          <Button variant="outline" onClick={() => setCancelling(true)} className="mt-4">
            {bill.kind === "return" ? text.cancelReturn : text.cancel}
          </Button>
        </div>
      )}
      {paying && <PaymentDialog vendor={vendor} bill={{ id: bill.id, left }} onClose={() => setPaying(false)} />}
      {cancelling && (
        <ReasonDialog
          title={bill.kind === "return" ? `${text.cancelReturn}?` : text.cancelTitle}
          lead={bill.kind === "return" ? text.cancelReturnText : text.cancelText}
          action={bill.kind === "return" ? text.cancelReturn : text.cancel}
          onConfirm={(reason) => keep(cancelBill(state, bill.id, reason, actor()), text.cancelDone)}
          onClose={() => setCancelling(false)}
        />
      )}
    </>
  );
}
