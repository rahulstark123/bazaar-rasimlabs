"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { appText } from "@/data/content";
import { ticks, type Bucket } from "@/lib/inventory/reports";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { reports: text } = appText;
const day = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const shortDay = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
const month = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "long", year: "numeric" });
const shortMonth = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "short" });
/** 18 becomes "6 pm". */
export const hourName = (hour: number) => `${hour % 12 || 12} ${hour % 24 < 12 ? "am" : "pm"}`;

export function bucketName({ kind, start, end }: Bucket): string {
  if (kind === "hour") return `${hourName(Number(start))} to ${hourName(Number(end))}`;
  if (kind === "day") return day.format(Date.parse(start));
  if (kind === "week") return `${shortDay.format(Date.parse(start))} to ${shortDay.format(Date.parse(end))}`;
  return month.format(Date.parse(`${start}-01`));
}
export const shortName = ({ kind, start }: Bucket) => (kind === "hour" ? hourName(Number(start)) : kind === "month" ? shortMonth.format(Date.parse(`${start}-01`)) : shortDay.format(Date.parse(start)));

const compact = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
/** 1,250, then 12.5K, then 1.2L, as people in India say it. */
export function axisMoney(paise: number, largest: number) {
  const rupees = paise / 100;
  if (largest < 1_000_000 || rupees === 0) return `₹${compact.format(rupees)}`;
  return largest < 10_000_000 ? `₹${compact.format(rupees / 1000)}K` : `₹${compact.format(rupees / 100_000)}L`;
}

const LABELS = 6;

/** One measure, so one colour. The line above reads out the bar that is touched, or the best one. */
export function SalesChart({ bars }: { bars: Bucket[] }) {
  const [active, setActive] = useState<number | null>(null);
  const best = bars.reduce((top, bar, position) => (bar.sales > bars[top].sales ? position : top), 0);
  const steps = ticks(bars[best].sales);
  const largest = steps[steps.length - 1];
  const shown = bars[Math.min(active ?? best, bars.length - 1)];
  const every = Math.ceil(bars.length / LABELS);

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.min(Math.max(Math.floor(((event.clientX - box.left) / box.width) * bars.length), 0), bars.length - 1));
  }
  function press(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive(Math.min(Math.max((active ?? best) + move, 0), bars.length - 1));
  }

  return (
    <figure>
      <figcaption className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="font-display text-2xl sm:text-3xl">{text.chart[bars[0].kind]}</h2>
        <p aria-live={active === null ? "off" : "polite"} className="min-h-12 tabular-nums sm:text-right">
          <span className="block text-sm text-muted-foreground">
            {active === null && `${text.best}: `}
            {bucketName(shown)}
          </span>
          <strong className="text-lg font-semibold">{formatPaise(shown.sales)}</strong>
          <span className="text-sm text-muted-foreground">
            {" "}
            · {text.profit} {formatPaise(shown.profit)} · {shown.bills} {shown.bills === 1 ? text.bill : text.bills}
          </span>
        </p>
      </figcaption>
      <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 print:break-inside-avoid">
        <div aria-hidden="true" className="relative h-56 w-12 text-right text-xs tabular-nums text-muted-foreground sm:h-64">
          {steps.map((step) => (
            <span key={step} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(step / largest) * 100}%` }}>
              {axisMoney(step, largest)}
            </span>
          ))}
        </div>
        <div
          tabIndex={0}
          role="group"
          aria-label={`${text.chart[bars[0].kind]}. ${text.chartHelp}`}
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
          onKeyDown={press}
          onBlur={() => setActive(null)}
          className="relative h-56 touch-pan-y sm:h-64"
        >
          {steps.map((step) => (
            <span key={step} aria-hidden="true" className={cn("absolute inset-x-0 border-t", step === 0 ? "border-foreground/50" : "border-border")} style={{ bottom: `${(step / largest) * 100}%` }} />
          ))}
          <div aria-hidden="true" className="absolute inset-0 flex items-end">
            {bars.map((bar, position) => (
              <span key={bar.start} className="flex h-full flex-1 items-end justify-center px-px">
                <span
                  className={cn("w-full max-w-6 rounded-t bg-cobalt-700 transition-opacity [print-color-adjust:exact] motion-reduce:transition-none dark:bg-cobalt-400 dark:print:bg-cobalt-700", active !== null && active !== position && "opacity-45")}
                  style={{ height: `${(Math.max(bar.sales, 0) / largest) * 100}%` }}
                />
              </span>
            ))}
          </div>
        </div>
        <div aria-hidden="true" className="col-start-2 mt-2 flex h-5 text-xs text-muted-foreground">
          {bars.map((bar, position) => (
            <span key={bar.start} className="relative flex-1">
              {/* Counted from the end, so the latest one always has its name. */}
              {(bars.length - 1 - position) % every === 0 && <span className={cn("absolute whitespace-nowrap", position === bars.length - 1 && bars.length > 8 ? "right-0" : "left-1/2 -translate-x-1/2")}>{shortName(bar)}</span>}
            </span>
          ))}
        </div>
      </div>
      <details className="mt-3 print:hidden">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-brand underline underline-offset-4">{text.table}</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead>
            <tr className="border-b-2 border-foreground text-sm">
              <th scope="col" className="py-2 pr-3 font-semibold">{text.when}</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">{text.sales}</th>
              <th scope="col" className="py-2 pl-3 text-right font-semibold">{text.profit}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {bars.map((bar) => (
              <tr key={bar.start}>
                <th scope="row" className="py-2.5 pr-3 font-normal">{bucketName(bar)}</th>
                <td className="px-3 py-2.5 text-right font-medium">{formatPaise(bar.sales)}</td>
                <td className="py-2.5 pl-3 text-right">{formatPaise(bar.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
