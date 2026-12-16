import { Minus, Plus } from "lucide-react";
import { useShop } from "@/components/shop/shop-frame";
import { appText, shopText as text } from "@/data/content";
import { allowsDecimals, formatQuantity, type Unit } from "@/lib/inventory/quantity";
import { cn } from "@/lib/utils";

const button = "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center disabled:cursor-default disabled:opacity-40";

/** "Add" until something is in the cart, then minus, the quantity and plus. */
export function Quantity({ variantId, name, unit, soldOut = false, className }: { variantId: string; name: string; unit: Unit; soldOut?: boolean; className?: string }) {
  const { shop, lines, step } = useShop();
  const line = lines.find((item) => item.variantId === variantId);
  if (!line) {
    if (soldOut) return <span className={cn("flex min-h-11 items-center text-sm font-medium text-muted-foreground", className)}>{text.soldOut}</span>;
    if (shop.online.paused) return null;
    return (
      <button type="button" onClick={() => step(variantId, 1)} className={cn("h-11 min-w-20 cursor-pointer rounded-full border border-brand bg-card px-4 font-semibold text-brand hover:bg-cobalt-50", className)}>
        {text.add}
        <span className="sr-only"> {name}</span>
      </button>
    );
  }
  return (
    <div role="group" aria-label={name} className={cn("flex items-center justify-between rounded-full bg-brand text-brand-foreground", className)}>
      <button type="button" aria-label={`${text.less} ${name}`} onClick={() => step(variantId, -1)} className={button}>
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <span aria-live="polite" className="min-w-6 whitespace-nowrap text-center text-sm font-semibold tabular-nums">
        {formatQuantity(line.quantity)}
        {allowsDecimals(unit) && ` ${appText.units[unit]}`}
      </span>
      <button type="button" aria-label={`${text.more} ${name}`} disabled={line.full} onClick={() => step(variantId, 1)} className={button}>
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
