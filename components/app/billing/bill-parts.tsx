"use client";

import { useStore } from "@/components/app/store";
import { lineAmount } from "@/components/app/orders/order-parts";
import type { BillData } from "@/components/app/orders/bill-dialog";
import { Tabs } from "@/components/app/tabs";
import { appText } from "@/data/content";
import { creditOf, lineNet, type Sale, type State } from "@/lib/inventory/model";
import { returnsOf } from "@/lib/inventory/sales";
import { formatPaise } from "@/lib/money";

const { tabs, bills: text, message } = appText.billing;

export const BILLS = "/dashboard/sale/bills";
export const billPath = (id: string) => `${BILLS}/${id}`;

export const SaleTabs = () => (
  <Tabs
    label={tabs.label}
    items={[
      { href: "/dashboard/sale", label: tabs.sale },
      { href: BILLS, label: tabs.bills },
    ]}
  />
);

/** Cash, UPI and credit of a bill, without the empty ones. */
export const partsOf = (sale: Sale) => ([["cash", sale.paid.cash], ["upi", sale.paid.upi], ["credit", creditOf(sale)]] as const).filter(([, money]) => money !== 0);

/** A sale in the form the printed bill needs. */
export function billOf(state: State, sale: Sale): BillData {
  const customer = state.customers.find((item) => item.id === sale.customerId);
  const order = state.webOrders.find((item) => item.id === sale.orderId);
  return {
    number: sale.number,
    at: sale.at,
    shopId: sale.shopId,
    lines: sale.lines,
    total: sale.total,
    fee: sale.fee,
    discount: sale.discount,
    name: customer?.name ?? order?.name,
    address: customer?.address ?? order?.address,
    parts: partsOf(sale).map(([key, money]) => [text.parts[key], money]),
    returned: returnsOf(state, sale.id).reduce((sum, item) => sum + item.total, 0),
    cancelled: sale.cancelled !== null,
  };
}

/** The bill as a WhatsApp message. */
export function billMessage(business: string, sale: Sale, name: string): string {
  const due = creditOf(sale);
  return [
    `${message.hello}${name && ` ${name}`}. ${message.bill} ${business}, ${sale.number}:`,
    ...sale.lines.map((line) => `${line.name}: ${formatPaise(line.total)}`),
    sale.discount > 0 && `${message.discount}: ${formatPaise(-sale.discount)}`,
    sale.fee > 0 && `${text.delivery}: ${formatPaise(sale.fee)}`,
    `${message.total}: ${formatPaise(sale.total)}`,
    due > 0 && `${message.due}: ${formatPaise(due)}`,
    message.thanks,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Goods, discount, total and how it was paid. Also used for returns, where every number has a minus sign. */
export function SaleSums({ sale }: { sale: Sale }) {
  const { state } = useStore();
  return (
    <>
      <ul className="divide-y divide-border border-y border-border">
        {sale.lines.map((line) => (
          <li key={line.variantId} className="flex justify-between gap-4 py-3 tabular-nums">
            <span className="min-w-0">
              <span className="wrap-anywhere block font-medium">{line.name}</span>
              <span className="block text-sm text-muted-foreground">
                {lineAmount(state, line)} × {formatPaise(line.price)}
              </span>
            </span>
            <span className="font-medium">{formatPaise(sale.returnOf ? lineNet(line) : line.total)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 pt-4 tabular-nums">
        {sale.discount > 0 && (
          <>
            <dt>{text.discount}</dt>
            <dd className="text-right">{formatPaise(-sale.discount)}</dd>
          </>
        )}
        {sale.fee !== 0 && (
          <>
            <dt>{text.delivery}</dt>
            <dd className="text-right">{formatPaise(sale.fee)}</dd>
          </>
        )}
        <dt className="self-end font-medium">{text.total}</dt>
        <dd className="text-right font-display text-4xl leading-tight">{formatPaise(sale.total)}</dd>
        {partsOf(sale).map(([key, money]) => (
          <div key={key} className={key === "credit" && money > 0 ? "col-span-2 flex justify-between font-semibold text-notice" : "col-span-2 flex justify-between text-muted-foreground"}>
            <dt>{text.parts[key]}</dt>
            <dd>{formatPaise(money)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
