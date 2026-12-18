"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { BusyMap } from "@/components/app/analytics/busy-map";
import { TrendChart } from "@/components/app/analytics/trend-chart";
import { useOpenForm } from "@/components/app/open-form";
import { Empty, PageHeading, ProductPicture, amount, sectionTitle } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill } from "@/components/ui/field";
import { appText } from "@/data/content";
import { boughtTogether, busyTimes, canCompare, change, movers, onlineNumbers, runningOut, shopRows, type Mover } from "@/lib/inventory/analytics";
import { ALL } from "@/lib/inventory/model";
import { ONE, allowsDecimals } from "@/lib/inventory/quantity";
import { Tips } from "@/components/app/ai/tips";
import { buckets, rangeBefore, salesIn, sumSales, type Range, type Sums } from "@/lib/inventory/reports";
import { daysAgoKey } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { analytics: text } = appText;
const PERIODS = { week: 7, month: 30, quarter: 90 } as const;
type Period = keyof typeof PERIODS;
const RUN_OUT_DAYS = 14;

const rupees = (paise: number) => formatPaise(Math.round(paise / 100) * 100);
const averageBill = ({ sales, bills }: Sums) => (bills ? sales / bills : 0);

/** "12% more than before", with an arrow, so colour is never the only sign. */
function Change({ now, before, short = false }: { now: number; before: number; short?: boolean }) {
  const percent = change(now, before);
  if (percent === null) return null;
  if (percent === 0) return <span className="text-sm text-muted-foreground">{text.same}</span>;
  const Arrow = percent > 0 ? ArrowUp : ArrowDown;
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-medium tabular-nums", percent > 0 ? "text-brand" : "text-notice")}>
      <Arrow className="size-4 shrink-0" aria-hidden="true" />
      {Math.abs(percent)}% {percent > 0 ? text.more : text.less} {!short && text.than}
    </span>
  );
}

function Movers({ title, none, rows }: { title: string; none: string; rows: Mover[] }) {
  return (
    <section>
      <h2 className={sectionTitle}>{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-muted-foreground">{none}</p>
      ) : (
        <ul className="mt-3 divide-y divide-border border-y border-border">
          {rows.slice(0, 4).map(({ product, now, before, difference }) => {
            const Arrow = difference > 0 ? ArrowUp : ArrowDown;
            return (
              <li key={product.id}>
                <Link href={`/dashboard/products/${product.id}`} className="group flex items-center gap-4 py-3">
                  <ProductPicture product={product} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-snug underline-offset-4 group-hover:underline">{product.name}</span>
                    <span className="block text-sm tabular-nums text-muted-foreground">
                      {rupees(before)} to {rupees(now)}
                    </span>
                  </span>
                  <span className={cn("flex items-center gap-1 font-semibold tabular-nums", difference > 0 ? "text-brand" : "text-notice")}>
                    <Arrow className="size-4" aria-hidden="true" />
                    {rupees(Math.abs(difference))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function RunOut() {
  const openForm = useOpenForm();
  const { state, scope } = useStore();
  const rows = runningOut(state, scope, RUN_OUT_DAYS);
  const lasts = (days: number) => (days === 0 ? text.lasts.zero : days === 1 ? text.lasts.one : text.lasts.many.replace("{days}", String(days)));
  return (
    <section className="rounded-3xl bg-cobalt-50 p-5 sm:p-8 dark:bg-card">
      <h2 className={sectionTitle}>{text.runOut}</h2>
      <p className="mt-1 text-pretty text-muted-foreground">{rows.length ? text.runOutText : text.runOutNone.replace("{days}", String(RUN_OUT_DAYS))}</p>
      {rows.length > 0 && (
        <ul className="mt-3 grid gap-x-12 lg:grid-cols-2">
          {rows.slice(0, 8).map(({ product, variantId, name, shop, left, perDay, days }) => {
            const vendor = state.vendors.find((item) => item.productIds.includes(product.id));
            const speed = allowsDecimals(product.unit) ? Math.max(perDay, 100) : Math.max(Math.round(perDay / ONE) * ONE, ONE);
            return (
              <li key={`${variantId}-${shop.id}`} className="flex items-center gap-4 border-t border-foreground/15 py-3.5">
                <ProductPicture product={product} className="bg-white" />
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/products/${product.id}`} className="font-medium leading-snug underline-offset-4 hover:underline">
                    {name}
                  </Link>
                  <p className={cn("text-sm font-semibold tabular-nums", days <= 3 ? "text-red-700 dark:text-red-300" : "text-foreground")}>{lasts(days)}</p>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    {amount(left, product.unit)} {text.left}
                    {perDay >= 100 && `, ${amount(Math.round(speed / 100) * 100, product.unit)} ${text.perDay}`}
                    {scope === ALL && `, ${shop.name}`}
                  </p>
                </div>
                <Button variant="outline" onClick={() => openForm({ kind: "purchase", mode: "order", vendorId: vendor?.id })}>
                  {text.order}
                  <span className="sr-only">: {name}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Online({ range }: { range: Range }) {
  const { state, scope } = useStore();
  const numbers = onlineNumbers(state, scope, range);
  const rows: [string, string | number][] = [
    [text.completed, numbers.completed],
    [text.lost, numbers.lost],
    ...(numbers.reason ? [[text.reason, numbers.reason[0]] as [string, string]] : []),
    ...(numbers.open ? [[text.open, numbers.open] as [string, number]] : []),
    ...(numbers.wait !== null ? [[text.wait, `${numbers.wait} ${text.minutes}`] as [string, string]] : []),
    [text.customers, numbers.customers],
    [text.back, numbers.back],
  ];
  return (
    <section>
      <h2 className={sectionTitle}>{text.online}</h2>
      {numbers.orders === 0 ? (
        <>
          <p className="mt-2 text-muted-foreground">{text.onlineNone}</p>
          <Link href="/dashboard/online" className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
            {text.onlineShare}
          </Link>
        </>
      ) : (
        <dl className="mt-3 divide-y divide-border border-y border-border tabular-nums">
          {[[text.orders, numbers.orders] as [string, number], ...rows].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-5 py-3">
              <dt className={label === text.reason ? "pl-4 text-muted-foreground" : undefined}>{label}</dt>
              <dd className={cn("text-right", label === text.reason ? "text-muted-foreground" : "font-semibold")}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function AnalyticsScreen() {
  const { state, scope } = useStore();
  const [period, setPeriod] = useState<Period>("month");
  const days = PERIODS[period];
  const range: Range = { from: daysAgoKey(days - 1), to: daysAgoKey(0) };
  const sales = salesIn(state, scope, range);
  const older = canCompare(state, scope, range) ? salesIn(state, scope, rangeBefore(range)) : null;
  const now = sumSales(sales);
  const before = older && sumSales(older);
  const moved = older && movers(state, sales, older);
  const pairs = boughtTogether(state, sales).slice(0, 3);
  const numbers: [string, (sums: Sums) => number, (value: number) => string][] = [
    [text.numbers.sales, (sums) => sums.sales, rupees],
    [text.numbers.profit, (sums) => sums.profit, rupees],
    [text.numbers.bills, (sums) => sums.bills, String],
    [text.numbers.average, averageBill, rupees],
  ];

  return (
    <>
      <PageHeading
        title={text.title}
        lead={text.lead}
        action={
          <Button asChild variant="outline" className="h-13 px-6 text-base">
            <Link href="/dashboard/reports">{text.allReports}</Link>
          </Button>
        }
      />
      <div role="radiogroup" aria-label={text.period} className="mt-7 flex flex-wrap gap-2">
        {(Object.keys(PERIODS) as Period[]).map((value) => (
          <ChoicePill key={value} type="radio" name="analytics-period" checked={period === value} onChange={() => setPeriod(value)}>
            {text.periods[value]}
          </ChoicePill>
        ))}
      </div>

      {sales.length === 0 ? (
        <div className="mt-8">
          <Empty title={text.empty}>{text.emptyText}</Empty>
        </div>
      ) : (
        <>
          <dl className="mt-9 grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4 lg:gap-x-0 lg:divide-x lg:divide-border">
            {numbers.map(([label, read, show]) => (
              <div key={label} className="lg:px-7 lg:first:pl-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-display text-[2.5rem] leading-none tracking-[-0.02em] sm:text-5xl">{show(read(now))}</dd>
                {before && (
                  <dd className="mt-2.5">
                    <Change now={read(now)} before={read(before)} />
                  </dd>
                )}
              </div>
            ))}
          </dl>
          {!before && <p className="mt-6 text-muted-foreground">{text.noCompare}</p>}
          <div className="mt-12">
            <Tips key={scope} />
          </div>

          <section className="mt-14">
            <h2 className={cn(sectionTitle, "mb-4")}>{text.trend}</h2>
            <TrendChart key={`${period}/${scope}`} now={buckets(sales, range)} before={older && buckets(older, rangeBefore(range))} days={days} />
          </section>

          <div className="mt-14">
            <RunOut />
          </div>

          <div className="mt-14 grid gap-x-14 gap-y-14 lg:grid-cols-2">
            <section className="min-w-0">
              <h2 className={sectionTitle}>{text.busy}</h2>
              <BusyMap key={`${period}/${scope}`} busy={busyTimes(sales)} />
            </section>
            <Online range={range} />
            {moved && <Movers title={text.up} none={text.upNone} rows={moved.up} />}
            {moved && <Movers title={text.down} none={text.downNone} rows={moved.down} />}
            {pairs.length > 0 && (
              <section>
                <h2 className={sectionTitle}>{text.together}</h2>
                <p className="mt-1 text-pretty text-muted-foreground">{text.togetherText}</p>
                <ul className="mt-3 divide-y divide-border border-y border-border">
                  {pairs.map(({ first, second, share }) => (
                    <li key={`${first.id}-${second.id}`} className="flex items-center gap-4 py-3">
                      <span className="flex -space-x-3">
                        <ProductPicture product={first} className="ring-2 ring-background" />
                        <ProductPicture product={second} className="ring-2 ring-background" />
                      </span>
                      <p className="min-w-0 flex-1 text-pretty tabular-nums">{text.togetherRow.replace("{share}", String(share)).replace("{first}", first.name).replace("{second}", second.name)}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {scope === ALL && state.shops.length > 1 && (
              <section>
                <h2 className={sectionTitle}>{text.shops}</h2>
                <table className="mt-3 w-full text-left tabular-nums">
                  <thead>
                    <tr className="border-b-2 border-foreground text-sm">
                      <th scope="col" className="py-2.5 pr-3 font-semibold">{text.shop}</th>
                      <th scope="col" className="px-3 py-2.5 text-right font-semibold">{text.numbers.sales}</th>
                      <th scope="col" className="py-2.5 pl-3 text-right font-semibold">{text.numbers.profit}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {shopRows(state, range).map((row) => (
                      <tr key={row.shop.id} className="align-top">
                        <th scope="row" className="py-3 pr-3 font-medium">{row.shop.name}</th>
                        {(["sales", "profit"] as const).map((key) => (
                          <td key={key} className="py-3 pl-3 text-right last:pr-0">
                            <span className="block font-semibold">{rupees(row.now[key])}</span>
                            {before && <Change short now={row.now[key]} before={row.before[key]} />}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        </>
      )}
    </>
  );
}
