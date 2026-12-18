"use client";

import { Calculator as CalculatorIcon, Coins, Percent, ReceiptIndianRupee, Scale, StickyNote, TrendingUp, type LucideIcon } from "lucide-react";
import { Calculator } from "@/components/app/tools/calculator";
import { CashTool, NotesTool } from "@/components/app/tools/kept";
import { fill } from "@/components/app/tools/parts";
import { DiscountTool, GstTool, MarginTool, PerKgTool } from "@/components/app/tools/sums";
import { Dialog } from "@/components/ui/field";
import { toolsText } from "@/data/content";
import { cn } from "@/lib/utils";

/** Small helpers a shop uses all day. Each opens in a modal from the bar on the right, or from More on a phone. */
export const TOOLS = [
  { key: "calculator", Icon: CalculatorIcon, Body: Calculator },
  { key: "gst", Icon: ReceiptIndianRupee, Body: GstTool },
  { key: "margin", Icon: TrendingUp, Body: MarginTool },
  { key: "discount", Icon: Percent, Body: DiscountTool },
  { key: "perKg", Icon: Scale, Body: PerKgTool },
  { key: "cash", Icon: Coins, Body: CashTool },
  { key: "notes", Icon: StickyNote, Body: NotesTool },
] as const satisfies readonly { key: keyof typeof toolsText; Icon: LucideIcon; Body: () => React.ReactNode }[];
export type ToolKey = (typeof TOOLS)[number]["key"];

export function ToolDialog({ tool, onClose }: { tool: ToolKey; onClose: () => void }) {
  const { Body } = TOOLS.find((item) => item.key === tool)!;
  const text = toolsText[tool];
  return (
    <Dialog title={text.name} lead={text.lead} onClose={onClose}>
      <Body />
    </Dialog>
  );
}

/** The bar of tools on the right of wide screens. */
export function ToolRail({ onOpen }: { onOpen: (tool: ToolKey) => void }) {
  return (
    <aside aria-label={toolsText.title} className="hidden border-l border-border bg-card lg:block print:hidden">
      <div className="sticky top-0 flex max-h-dvh flex-col items-center gap-1 overflow-y-auto px-2 py-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{toolsText.title}</p>
        {TOOLS.map(({ key, Icon }) => (
          <button
            key={key}
            type="button"
            aria-haspopup="dialog"
            aria-label={fill(toolsText.open, { tool: toolsText[key].name })}
            title={toolsText[key].name}
            onClick={() => onOpen(key)}
            className={cn(
              "group flex min-h-16 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-cobalt-50 hover:text-brand focus-visible:outline-2 focus-visible:outline-ring dark:hover:bg-muted dark:hover:text-foreground",
            )}
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-sand-200 text-cobalt-950 transition-colors group-hover:bg-brand group-hover:text-brand-foreground">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            {toolsText[key].short}
          </button>
        ))}
      </div>
    </aside>
  );
}

/** The same tools in a list, for the More sheet on a phone. */
export function ToolList({ onOpen }: { onOpen: (tool: ToolKey) => void }) {
  return (
    <section aria-label={toolsText.title} className="mt-6">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{toolsText.title}</h3>
      <ul className="mt-3 grid grid-cols-4 gap-2">
        {TOOLS.map(({ key, Icon }) => (
          <li key={key}>
            <button type="button" aria-haspopup="dialog" aria-label={fill(toolsText.open, { tool: toolsText[key].name })} onClick={() => onOpen(key)} className="flex min-h-20 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl text-xs font-medium hover:bg-foreground/[0.05]">
              <span className="flex size-11 items-center justify-center rounded-full bg-sand-200 text-cobalt-950">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              {toolsText[key].short}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
