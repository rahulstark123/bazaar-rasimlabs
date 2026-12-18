"use client";

import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { lineAmount } from "@/components/app/orders/order-parts";
import { useStore } from "@/components/app/store";
import { QrPicture } from "@/components/pay-qr";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/field";
import { appText } from "@/data/content";
import type { Payment, SaleLine } from "@/lib/inventory/model";
import { formatDate, formatTime } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { payAccounts } from "@/lib/payments";

const { webOrders: text, settings, billing: { bills: billing } } = appText;
/** A finished sale, or an online order that is not a sale yet. An order has `payment` and `paid`, a sale has `parts`. */
export type BillData = {
  number?: string;
  at: string;
  shopId: string;
  lines: SaleLine[];
  total: number;
  name?: string;
  address?: string;
  fee?: number;
  discount?: number;
  payment?: Payment;
  paid?: boolean;
  /** How a sale was paid, such as Cash ₹100 and Pay later ₹50. */
  parts?: [label: string, paise: number][];
  /** Below zero when something came back. */
  returned?: number;
  cancelled?: boolean;
};

/** Plain black on white and as wide as the paper, so it fits both A4 and a small bill printer. */
function Paper({ bill }: { bill: BillData }) {
  const { state, business } = useStore();
  const shop = state.shops.find((item) => item.id === bill.shopId);
  const unpaid = bill.paid === false;
  const [account] = unpaid && state.pay.bill.qr ? payAccounts(state.pay, bill.shopId) : [];
  const bank = unpaid && state.pay.bill.bank ? state.pay.bank : null;
  return (
    <div className="mx-auto max-w-sm bg-white text-sm text-black tabular-nums">
      <div className="text-center">
        <p className="font-display text-2xl leading-tight">{business}</p>
        <p>{shop?.online.address || `${shop?.name}, ${shop?.city}`}</p>
        {shop?.online.phone && <p>{shop.online.phone.replace("+91", "+91 ")}</p>}
      </div>
      <div className="mt-3 flex justify-between gap-3 border-y border-dashed border-black py-2">
        <span className="font-semibold">
          {text.bill} {bill.number}
        </span>
        <span>
          {formatDate(bill.at)}, {formatTime(bill.at)}
        </span>
      </div>
      {bill.name && (
        <p className="wrap-anywhere mt-2">
          {bill.name}
          {bill.address && <span className="block">{bill.address}</span>}
        </p>
      )}
      <table className="mt-2 w-full text-left">
        <tbody>
          {bill.lines.map((line) => (
            <tr key={line.variantId} className="break-inside-avoid align-top">
              <td className="py-1.5 pr-3">
                <span className="font-medium">{line.name}</span>
                <span className="block">
                  {lineAmount(state, line)} × {formatPaise(line.price)}
                </span>
              </td>
              <td className="py-1.5 text-right">{formatPaise(line.total)}</td>
            </tr>
          ))}
          {!!bill.discount && (
            <tr>
              <td className="py-1.5 pr-3">{billing.discount}</td>
              <td className="py-1.5 text-right">{formatPaise(-bill.discount)}</td>
            </tr>
          )}
          {!!bill.fee && (
            <tr>
              <td className="py-1.5 pr-3">{text.delivery}</td>
              <td className="py-1.5 text-right">{formatPaise(bill.fee)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="mt-1 flex items-baseline justify-between border-t border-black pt-2 text-xl font-semibold">
        <span>{text.total}</span>
        <span>{formatPaise(bill.total)}</span>
      </p>
      {bill.payment && (
        <p>
          {unpaid ? text.collect : text.paid}, {text.pays[bill.payment]}
        </p>
      )}
      {bill.parts?.map(([label, paise]) => (
        <p key={label} className="flex justify-between">
          <span>{label}</span>
          <span>{formatPaise(paise)}</span>
        </p>
      ))}
      {!!bill.returned && (
        <p className="mt-1 flex justify-between font-semibold">
          <span>{bill.cancelled ? billing.cancelled : billing.returns}</span>
          <span>{formatPaise(bill.returned)}</span>
        </p>
      )}
      {account && (
        <div className="mt-3 break-inside-avoid border-t border-dashed border-black pt-3 text-center">
          <p className="font-semibold">
            {settings.pay.scan} {formatPaise(bill.total)}
          </p>
          <QrPicture account={account} paise={bill.total} note={bill.number} className="mx-auto w-40 rounded-none border-0" />
          <p className="wrap-anywhere">{account.upi || account.name}</p>
        </div>
      )}
      {bank && (
        <div className="wrap-anywhere mt-3 break-inside-avoid border-t border-dashed border-black pt-2">
          <p className="font-semibold">{settings.bank.title}</p>
          <p>{bank.holder}</p>
          <p>
            {settings.bank.account}: {bank.account}
          </p>
          <p>
            {settings.bank.ifsc}: {bank.ifsc}
          </p>
        </div>
      )}
      <p className="mt-3 border-t border-dashed border-black pt-2 text-center">
        {text.includes} {text.thanks}
      </p>
    </div>
  );
}

/** Shows the bill first. Only the copy at the end of the page is printed, see .print-only in globals.css. */
export function BillDialog({ bill, onClose }: { bill: BillData; onClose: () => void }) {
  return (
    <Dialog title={text.bill} onClose={onClose}>
      <div className="mt-5 rounded-xl border border-border bg-white p-5">
        <Paper bill={bill} />
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={() => window.print()} className="h-13 flex-1 text-base">
          <Printer aria-hidden="true" />
          {text.print}
        </Button>
        <Button variant="outline" onClick={onClose} className="h-13 flex-1 text-base">
          {appText.close}
        </Button>
      </div>
      {createPortal(
        <div className="print-only">
          <Paper bill={bill} />
        </div>,
        document.body,
      )}
    </Dialog>
  );
}
