"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisMoney, bucketName, shortName } from "@/components/app/reports/sales-chart";
import { appText } from "@/data/content";
import { ticks, type Bucket } from "@/lib/inventory/reports";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { analytics: text } = appText;
const LABELS = 4;

const Key = ({ name, old = false }: { name: string; old?: boolean }) => (
  <span className="flex items-center gap-2 text-sm">
    <span aria-hidden="true" className={cn("h-0.5 w-5 rounded-full", old ? "bg-foreground/40" : "bg-cobalt-700 dark:bg-cobalt-400")} />
    {name}
  </span>
);

/** This time as a strong line over the time before as a quiet one. Both start at the same point, so day 1 is above day 1. */
export function TrendChart({ now, before, days }: { now: Bucket[]; before: Bucket[] | null; days: number }) {
  const [active, setActive] = useState<number | null>(null);
  const last = now.length - 1;
  const steps = ticks(Math.max(...now.map((bar) => bar.sales), ...(before ?? []).map((bar) => bar.sales)));
  const largest = steps[steps.length - 1];
  const x = (position: number) => (last ? (position / last) * 100 : 50);
  const y = (bar: Bucket) => (Math.max(bar.sales, 0) / largest) * 100;
  const path = (bars: Bucket[]) => bars.map((bar, position) => `${position ? "L" : "M"}${x(position)} ${100 - y(bar)}`).join(" ");
  const at = Math.min(active ?? last, last);
  const every = Math.ceil(now.length / LABELS);
  const nowName = text.now.replace("{days}", String(days));
  const beforeName = text.before.replace("{days}", String(days));

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(Math.min(Math.max(Math.round(((event.clientX - box.left) / box.width) * last), 0), last));
  }
  function press(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive(Math.min(Math.max(at + move, 0), last));
  }

  return (
    <figure>
      <figcaption className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="flex flex-wrap gap-x-6 gap-y-1">
          <Key name={nowName} />
          {before && <Key name={beforeName} old />}
        </div>
        <p aria-live={active === null ? "off" : "polite"} className="tabular-nums">
          <span className="text-sm text-muted-foreground">{bucketName(now[at])}: </span>
          <strong className="font-semibold">{formatPaise(now[at].sales)}</strong>
          {before?.[at] && (
            <span className="block text-sm text-muted-foreground">
              {bucketName(before[at])}: {formatPaise(before[at].sales)}
            </span>
          )}
        </p>
      </figcaption>
      <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4">
        <div aria-hidden="true" className="relative h-56 w-12 text-right text-xs tabular-nums text-muted-foreground sm:h-72">
          {steps.map((step) => (
            <span key={step} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(step / largest) * 100}%` }}>
              {axisMoney(step, largest)}
            </span>
          ))}
        </div>
        <div
          tabIndex={0}
          role="group"
          aria-label={`${text.trend} ${text.help}`}
          onPointerDown={point}
          onPointerMove={point}
          onPointerLeave={(event) => event.pointerType === "mouse" && setActive(null)}
          onKeyDown={press}
          onBlur={() => setActive(null)}
          className="relative h-56 touch-pan-y sm:h-72"
        >
          {steps.map((step) => (
            <span key={step} aria-hidden="true" className={cn("absolute inset-x-0 border-t", step === 0 ? "border-foreground/50" : "border-border")} style={{ bottom: `${(step / largest) * 100}%` }} />
          ))}
          {active !== null && <span aria-hidden="true" className="absolute inset-y-0 border-l border-foreground/50" style={{ left: `${x(at)}%` }} />}
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {before && <path d={path(before)} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-foreground/40" />}
            <path d={`${path(now)} L${x(last)} 100 L${x(0)} 100 Z`} className="fill-cobalt-700/10 dark:fill-cobalt-400/10" />
            <path d={path(now)} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-cobalt-700 dark:stroke-cobalt-400" />
          </svg>
          <span aria-hidden="true" className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-cobalt-700 ring-2 ring-background dark:bg-cobalt-400" style={{ left: `${x(at)}%`, bottom: `${y(now[at])}%` }} />
        </div>
        <div aria-hidden="true" className="relative col-start-2 mt-2.5 h-5 text-xs text-muted-foreground">
          {now.map((bar, position) =>
            (last - position) % every ? null : (
              <span key={bar.start} className={cn("absolute whitespace-nowrap", position === last ? "right-0" : position === 0 ? "left-0" : "-translate-x-1/2")} style={position === last || position === 0 ? undefined : { left: `${x(position)}%` }}>
                {shortName(bar)}
              </span>
            ),
          )}
        </div>
      </div>
      <details className="mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-brand underline underline-offset-4">{appText.reports.table}</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead>
            <tr className="border-b-2 border-foreground text-sm">
              <th scope="col" className="py-2 pr-3 font-semibold">{appText.reports.when}</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">{nowName}</th>
              {before && <th scope="col" className="py-2 pl-3 text-right font-semibold">{beforeName}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {now.map((bar, position) => (
              <tr key={bar.start}>
                <th scope="row" className="py-2.5 pr-3 font-normal">{bucketName(bar)}</th>
                <td className="px-3 py-2.5 text-right font-medium">{formatPaise(bar.sales)}</td>
                {before && <td className="py-2.5 pl-3 text-right">{before[position] && formatPaise(before[position].sales)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
