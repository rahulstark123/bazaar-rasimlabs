"use client";

import { useState } from "react";
import { hourName } from "@/components/app/reports/sales-chart";
import { appText } from "@/data/content";
import type { busyTimes } from "@/lib/inventory/analytics";
import { cn } from "@/lib/utils";

const { analytics: text } = appText;
/** One colour from pale to strong. The first is for an hour without bills. */
const SHADES = ["bg-foreground/[0.06]", "bg-cobalt-700/20 dark:bg-cobalt-400/25", "bg-cobalt-700/45 dark:bg-cobalt-400/45", "bg-cobalt-700/70 dark:bg-cobalt-400/70", "bg-cobalt-700 dark:bg-cobalt-400"];

const billWords = (bills: number) => `${bills} ${bills === 1 ? text.bill : text.bills}`;

export function BusyMap({ busy: { counts, hours, best } }: { busy: ReturnType<typeof busyTimes> }) {
  const [active, setActive] = useState<{ day: number; hour: number } | null>(null);
  const shade = (bills: number) => SHADES[bills === 0 ? 0 : Math.ceil((bills / best.bills) * (SHADES.length - 1))];
  const at = active ?? best;
  return (
    <>
      <p className="mt-1 text-pretty text-muted-foreground">
        {text.busyText.replace("{day}", text.days[best.day]).replace("{from}", hourName(best.hour)).replace("{to}", hourName(best.hour + 1))}
      </p>
      <p className="mt-4 tabular-nums">
        <span className="text-sm text-muted-foreground">
          {text.days[at.day]}, {hourName(at.hour)} to {hourName(at.hour + 1)}:{" "}
        </span>
        <strong className="font-semibold">{billWords(counts[at.day][at.hour])}</strong>
      </p>
      <table className="mt-3 w-full table-fixed border-separate border-spacing-0.5 text-xs text-muted-foreground" onPointerLeave={() => setActive(null)}>
        <caption className="sr-only">{text.busy}</caption>
        <thead>
          <tr>
            <td className="w-9" />
            {hours.map((hour, position) => (
              <th key={hour} scope="col" className="relative h-5 p-0 font-normal">
                <span className="sr-only">{hourName(hour)}</span>
                {position % 3 === 0 && (
                  <span aria-hidden="true" className="absolute left-0 top-0 whitespace-nowrap">
                    {hourName(hour)}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {counts.map((day, position) => (
            <tr key={text.days[position]}>
              <th scope="row" className="p-0 text-left font-normal">
                <span aria-hidden="true">{text.shortDays[position]}</span>
                <span className="sr-only">{text.days[position]}</span>
              </th>
              {hours.map((hour) => (
                <td
                  key={hour}
                  onPointerEnter={() => setActive({ day: position, hour })}
                  onPointerDown={() => setActive({ day: position, hour })}
                  className={cn("h-7 rounded-sm p-0 [print-color-adjust:exact] sm:h-8", shade(day[hour]), at.day === position && at.hour === hour && "outline-2 outline-foreground")}
                >
                  <span className="sr-only">{day[hour]}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p aria-hidden="true" className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
        {text.fewer}
        {SHADES.map((value) => (
          <span key={value} className={cn("size-4 rounded-sm", value)} />
        ))}
        {text.most}
      </p>
    </>
  );
}
