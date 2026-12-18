"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Download, Lock, Printer } from "lucide-react";
import { Empty, PageHeading, ProductPicture, amount, sectionTitle } from "@/components/app/parts";
import { PLAN_PAGE, useCanUse } from "@/components/app/plan-lock";
import { SalesChart } from "@/components/app/reports/sales-chart";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Field } from "@/components/ui/field";
import { appText } from "@/data/content";
import { download, toCsv } from "@/lib/csv";
import { ALL, creditOf, findVariant, lineNet, type Sale } from "@/lib/inventory/model";
import { ONE } from "@/lib/inventory/quantity";
import {
  PERIODS, buckets, byCategory, byPayment, byPerson, byPlace, byShop, daysIn, lineProfit, losses, productRows, rangeBefore, rangeOf, salesIn, stockValue, sumSales, unsold,
  type Period, type ProductRow, type Range, type Share,
} from "@/lib/inventory/reports";
import { clockTime, dayKey, daysAgoKey, formatDate } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";

const { reports: text } = appText;
const FIRST = 8;
const SORTS = ["sales", "profit", "quantity"] as const;
/** The Free plan shows the last week only. */
const FREE_PERIODS = ["today", "yesterday", "week"] as const;

/** "Cash 100, UPI 50". Minus signs show money given back. */
const paidBy = (sale: Sale) =>
  ([["cash", sale.paid.cash], ["upi", sale.paid.upi], ["credit", creditOf(sale)]] as const)
    .filter(([, money]) => money !== 0)
    .map(([way, money]) => `${text.payments[way]} ${money / 100}`)
    .join(", ");

const percent = (part: number, whole: number) => Math.round((part / whole) * 100);

function Headline({ label, value, children }: { label: string; value: number; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-lg font-medium">{label}</h2>
      <p className="mt-1 font-display text-6xl leading-none tracking-[-0.03em] text-brand sm:text-7xl">{formatPaise(value)}</p>
      <div className="mt-3 grid gap-1 text-pretty tabular-nums text-muted-foreground">{children}</div>
    </div>
  );
}

function Products({ rows, withProfit }: { rows: ProductRow[]; withProfit: boolean }) {
  const [sort, setSort] = useState<(typeof SORTS)[number]>("sales");
  const [all, setAll] = useState(false);
  // Goods without a known profit go last, because nothing can be said about them.
  const value = (row: ProductRow) => row[sort] ?? -Infinity;
  const sorted = [...rows].sort((a, b) => value(b) - value(a) || b.sales - a.sales);
  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h2 className={sectionTitle}>{text.products}</h2>
        <div role="radiogroup" aria-label={text.sortBy} className="flex gap-2 print:hidden">
          {SORTS.filter((key) => withProfit || key !== "profit").map((key) => (
            <ChoicePill key={key} type="radio" name="report-sort" checked={sort === key} onChange={() => setSort(key)}>
              {text.sorts[key]}
            </ChoicePill>
          ))}
        </div>
      </div>
      <table className="mt-4 w-full text-left tabular-nums">
        <thead>
          <tr className="border-b-2 border-foreground text-sm">
            <th scope="col" className="py-2.5 pr-3 font-semibold">{text.product}</th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">{text.sales}</th>
            {withProfit && <th scope="col" className="py-2.5 pl-3 text-right font-semibold">{text.profit}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {sorted.slice(0, all ? undefined : FIRST).map(({ product, quantity, sales, profit, unknown }) => (
            <tr key={product.id} className="print:break-inside-avoid">
              <th scope="row" className="py-3 pr-3 font-medium">
                <Link href={`/dashboard/products/${product.id}`} className="group flex items-center gap-4">
                  <ProductPicture product={product} className="hidden sm:flex" />
                  <span className="min-w-0">
                    <span className="block leading-snug underline-offset-4 group-hover:underline">{product.name}</span>
                    <span className="block text-sm font-normal text-muted-foreground">{amount(quantity, product.unit)}</span>
                  </span>
                </Link>
              </th>
              <td className="px-3 py-3 text-right font-semibold">{formatPaise(sales)}</td>
              {withProfit && <td className="py-3 pl-3 text-right">
                {profit !== null && (
                  <>
                    <span className="font-semibold">{formatPaise(profit)}</span>
                    <span className="block text-sm text-muted-foreground">{percent(profit, sales - unknown)}%</span>
                  </>
                )}
                {unknown > 0 && <span className="block text-sm text-notice">{text.noCost}</span>}
              </td>}
            </tr>
          ))}
        </tbody>
      </table>
      {!all && sorted.length > FIRST && (
        <Button variant="outline" onClick={() => setAll(true)} className="mt-5 print:hidden">
          {text.showAll} ({sorted.length})
        </Button>
      )}
    </section>
  );
}

/** Parts of one whole as thin bars. Left out when there is only one part. */
function Split({ title, shares, name }: { title: string; shares: Share[]; name: (key: string) => string }) {
  if (shares.length < 2) return null;
  const whole = shares.reduce((sum, share) => sum + share.sales, 0);
  return (
    <section className="print:break-inside-avoid">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="mt-3 grid gap-3.5">
        {shares.map((share) => (
          <li key={share.key}>
            <p className="flex justify-between gap-4 tabular-nums">
              <span className="min-w-0 truncate">{name(share.key)}</span>
              <span>
                <span className="text-sm text-muted-foreground">{percent(share.sales, whole)}%</span> <strong className="font-semibold">{formatPaise(share.sales)}</strong>
              </span>
            </p>
            <span aria-hidden="true" className="mt-1.5 block h-2 rounded-r bg-foreground/[0.07]">
              <span className="block h-full rounded-r bg-cobalt-700 [print-color-adjust:exact] dark:bg-cobalt-400" style={{ width: `${(share.sales / whole) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const Rows = ({ rows }: { rows: [string, number][] }) => (
  <dl className="mt-3 divide-y divide-border border-y border-border">
    {rows.map(([label, value]) => (
      <div key={label} className="flex justify-between gap-5 py-3 tabular-nums">
        <dt>{label}</dt>
        <dd className="font-semibold">{formatPaise(value)}</dd>
      </div>
    ))}
  </dl>
);

export function ReportsScreen() {
  const { state, index, scope, say } = useStore();
  const full = useCanUse("reports");
  const periods = full ? PERIODS : FREE_PERIODS;
  const [period, setPeriod] = useState<Period>("week");
  const [custom, setCustom] = useState<Range>(() => ({ from: daysAgoKey(29), to: daysAgoKey(0) }));
  const [allUnsold, setAllUnsold] = useState(false);
  const datesWrong = period === "custom" && (!custom.from || !custom.to || custom.from > custom.to);
  const range = period !== "custom" ? rangeOf(period) : datesWrong ? rangeOf("month") : custom;

  const sales = salesIn(state, scope, range);
  const sums = sumSales(sales);
  const days = daysIn(range);
  const before = sumSales(salesIn(state, scope, rangeBefore(range)));
  const beforeWords = days === 1 ? text.before.one : text.before.many.replace("{days}", String(days));
  const shopName = (id: string) => state.shops.find((shop) => shop.id === id)?.name ?? "";
  const still = unsold(state, index, sales, scope);
  const worth = stockValue(state, index, scope);
  const lost = losses(state, scope, range);
  const lostRows = (["damage", "count", "transfer"] as const).filter((kind) => lost[kind] > 0).map((kind): [string, number] => [text.lossKinds[kind], lost[kind]]);
  const known = sums.sales - sums.fees - sums.unknown;
  const rangeWords = `${formatDate(range.from)}${days > 1 ? ` to ${formatDate(range.to)}` : ""}`;

  /** Every sold item as one row, so an accountant can add it up in any way. */
  function save() {
    const { columns } = text;
    const rows = [...sales].reverse().flatMap((sale) => {
      const start = [dayKey(sale.at), clockTime(sale.at), sale.number, shopName(sale.shopId), text.places[sale.orderId ? "online" : "counter"], state.customers.find((customer) => customer.id === sale.customerId)?.name ?? "", sale.by, paidBy(sale)];
      const items = sale.lines.map((line) => {
        const profit = lineProfit(line);
        return [...start, line.name, line.quantity / ONE, appText.units[findVariant(state.products, line.variantId)?.product.unit ?? "piece"], line.price / 100, line.off / 100, lineNet(line) / 100, line.cost === null ? "" : line.cost / 100, profit === null ? "" : profit / 100];
      });
      return sale.fee ? [...items, [...start, text.delivery, "", "", "", "", sale.fee / 100, "", ""]] : items;
    });
    download(`bazaar-sales-${range.from}-to-${range.to}.csv`, toCsv([Object.values(columns), ...rows]));
    say(text.downloaded);
  }

  return (
    <>
      <PageHeading
        title={text.title}
        lead={[scope === ALL ? appText.allShops : shopName(scope), rangeWords].join(", ")}
        action={
          <div className="flex flex-wrap gap-3 print:hidden">
            {full && <Button variant="outline" disabled={sales.length === 0} onClick={save} className="h-13 px-6 text-base">
              <Download aria-hidden="true" />
              {text.download}
            </Button>}
            <Button variant="outline" onClick={() => window.print()} className="h-13 px-6 text-base">
              <Printer aria-hidden="true" />
              {text.print}
            </Button>
          </div>
        }
      />
      <div role="radiogroup" aria-label={text.period} className="-mx-4 mt-7 flex gap-2 overflow-x-auto px-4 py-1.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 print:hidden">
        {periods.map((value) => (
          <ChoicePill key={value} type="radio" name="report-period" checked={period === value} onChange={() => setPeriod(value)}>
            {text.periods[value]}
          </ChoicePill>
        ))}
      </div>
      {!full && (
        <p className="mt-3 text-pretty text-muted-foreground print:hidden">
          <Lock className="mr-1.5 inline size-4 align-[-2px]" aria-hidden="true" />
          {appText.plan.locked.reports}{" "}
          <Link href={PLAN_PAGE} className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">
            {appText.plan.locked.go}
          </Link>
        </p>
      )}
      {period === "custom" && (
        <div className="mt-4 grid max-w-md grid-cols-2 gap-4 print:hidden">
          <Field id="report-from" type="date" max={daysAgoKey(0)} label={text.from} value={custom.from} error={datesWrong ? text.datesWrong : undefined} onChange={({ target }) => setCustom({ ...custom, from: target.value })} />
          <Field id="report-to" type="date" max={daysAgoKey(0)} label={text.to} value={custom.to} onChange={({ target }) => setCustom({ ...custom, to: target.value })} />
        </div>
      )}

      {sales.length === 0 ? (
        <div className="mt-8">
          <Empty title={text.empty}>{text.emptyText}</Empty>
        </div>
      ) : (
        <>
          <div className={full ? "mt-9 grid gap-10 sm:grid-cols-2" : "mt-9"}>
            <Headline label={text.sales} value={sums.sales}>
              <p>
                {sums.bills} {sums.bills === 1 ? text.bill : text.bills}, {sums.bills > 0 && `${formatPaise(Math.round(sums.sales / sums.bills / 100) * 100)} ${text.average}`}.
              </p>
              {before.bills > 0 && (
                <p>
                  {beforeWords}: {formatPaise(before.sales)}.
                </p>
              )}
              {sums.fees > 0 && (
                <p>
                  {text.fees} {formatPaise(sums.fees)}.
                </p>
              )}
            </Headline>
            {full && <Headline label={text.profit} value={sums.profit}>
              {known > 0 && (
                <p>
                  {percent(sums.profit, known)}% {text.ofSales}.{before.bills > 0 && ` ${beforeWords}: ${formatPaise(before.profit)}.`}
                </p>
              )}
              <p className="text-sm">{text.profitNote}</p>
              {sums.unknown > 0 && (
                <p className="text-sm font-medium text-notice">
                  {formatPaise(sums.unknown)} {text.unknown}{" "}
                  <Link href="/dashboard/products" className="underline underline-offset-4 print:hidden">
                    {text.unknownFix}
                  </Link>
                </p>
              )}
            </Headline>}
          </div>
          <div className="mt-14">
            <SalesChart key={`${range.from}/${range.to}/${scope}`} bars={buckets(sales, range)} />
          </div>
          <Products rows={productRows(state, sales)} withProfit={full} />
          <div className="mt-14 grid gap-x-14 gap-y-10 sm:grid-cols-2">
            <Split title={text.splits.category} shares={byCategory(state, sales)} name={(key) => key || text.other} />
            <div className="grid content-start gap-10">
              <Split title={text.splits.shop} shares={byShop(sales)} name={shopName} />
              <Split title={text.splits.payment} shares={byPayment(sales)} name={(key) => text.payments[key as keyof typeof text.payments]} />
              <Split title={text.splits.place} shares={byPlace(sales)} name={(key) => text.places[key as keyof typeof text.places]} />
              <Split title={text.splits.person} shares={byPerson(sales)} name={(key) => key} />
            </div>
          </div>
        </>
      )}

      <div className="mt-14 grid gap-x-14 gap-y-12 sm:grid-cols-2">
        <section>
          <h2 className={sectionTitle}>{text.unsold}</h2>
          <p className="mt-1 text-pretty text-muted-foreground">{still.length ? text.unsoldText : text.unsoldNone}</p>
          {still.length > 0 && (
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {still.slice(0, allUnsold ? undefined : 5).map(({ product, quantity, value }) => (
                <li key={product.id}>
                  <Link href={`/dashboard/products/${product.id}`} className="group flex items-center gap-4 py-3">
                    <ProductPicture product={product} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium underline-offset-4 group-hover:underline">{product.name}</span>
                      <span className="block text-sm tabular-nums text-muted-foreground">{amount(quantity, product.unit)}</span>
                    </span>
                    <span className="text-right tabular-nums">
                      {value === null ? (
                        <span className="text-sm text-notice">{text.noCost}</span>
                      ) : (
                        <>
                          <span className="block font-semibold">{formatPaise(value)}</span>
                          <span className="block text-sm text-muted-foreground">{text.stuck}</span>
                        </>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!allUnsold && still.length > 5 && (
            <Button variant="outline" onClick={() => setAllUnsold(true)} className="mt-5 print:hidden">
              {text.showAll} ({still.length})
            </Button>
          )}
        </section>
        <div className="grid content-start gap-12">
          <section className="print:break-inside-avoid">
            <h2 className={sectionTitle}>{text.stock}</h2>
            <Rows
              rows={[
                [text.stockCost, worth.cost],
                [text.stockPrice, worth.price],
              ]}
            />
            {worth.noCost > 0 && (
              <p className="mt-2 text-sm text-notice">
                {worth.noCost} {text.stockNoCost}
              </p>
            )}
          </section>
          <section className="print:break-inside-avoid">
            <h2 className={sectionTitle}>{text.losses}</h2>
            <p className="mt-1 text-pretty text-muted-foreground">{lostRows.length ? text.lossesText : text.lossesNone}</p>
            {lostRows.length > 0 && <Rows rows={lostRows} />}
          </section>
        </div>
      </div>
    </>
  );
}
