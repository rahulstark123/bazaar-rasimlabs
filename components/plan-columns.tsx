import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { content } from "@/data/content";
import { formatPaise } from "@/lib/money";
import { PLANS, PLAN_IDS, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

const { plans: text } = content;

/** The three plans side by side, on the website and in the app. `strong` is the one that stands out. */
export function PlanColumns({ strong, heading: Heading = "h3", action }: { strong: PlanId; heading?: "h2" | "h3"; action?: (plan: PlanId) => ReactNode }) {
  return (
    <ul className="grid gap-4 lg:grid-cols-3 lg:gap-0">
      {PLAN_IDS.map((id) => {
        const { name, text: lead, start, points } = text.items[id];
        const { price } = PLANS[id];
        const dark = id === strong;
        return (
          <li key={id} className={cn("flex flex-col rounded-3xl p-6 sm:p-8", dark ? "dark bg-cobalt-950 text-white ring-1 ring-white/15" : "border border-border lg:border-0")}>
            <Heading className="font-display text-3xl sm:text-4xl">{name}</Heading>
            <p className={cn("mt-2 text-pretty lg:min-h-12", dark ? "text-white/85" : "text-muted-foreground")}>{lead}</p>
            <p className="mt-6 font-display text-6xl leading-none tracking-[-0.03em] tabular-nums sm:text-7xl">{formatPaise(price)}</p>
            <p className={cn("mt-2", dark ? "text-white/85" : "text-muted-foreground")}>{price ? text.month : text.forever}</p>
            {action && <div className="mt-6">{action(id)}</div>}
            <div className={cn("mt-7 border-t pt-6", dark ? "border-white/20" : "border-border")}>
              {start && <p className="mb-4 font-semibold">{start}</p>}
              <ul className="grid gap-3.5">
                {points.map((point) => (
                  <li key={point} className="flex gap-3 text-pretty leading-snug">
                    <Check className={cn("mt-0.5 size-5 shrink-0", dark ? "text-sand-300" : "text-brand")} aria-hidden="true" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
