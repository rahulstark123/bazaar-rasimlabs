import Link from "next/link";
import { useStore } from "@/components/app/store";
import { appText } from "@/data/content";
import { ALL, findVariant, variantName, type Entry } from "@/lib/inventory/model";
import { formatQuantity } from "@/lib/inventory/quantity";
import { formatDate, formatTime } from "@/lib/inventory/time";
import { cn } from "@/lib/utils";

/** Ledger entries, newest first. `product` names each product and links to it. */
export function EntryList({ entries, product = false, date = false }: { entries: Entry[]; product?: boolean; date?: boolean }) {
  const { state, scope } = useStore();
  return (
    <ul className="divide-y divide-border">
      {entries.map((entry) => {
        const found = findVariant(state.products, entry.variantId);
        if (!found) return null;
        const shop = state.shops.find((item) => item.id === entry.shopId);
        const label = product ? variantName(found.product, found.variant) : [appText.kinds[entry.kind], found.variant.label].filter(Boolean).join(", ");
        const details = [product && appText.kinds[entry.kind], entry.reason, scope === ALL && shop?.name, `${appText.stock.by} ${entry.by}`, `${date ? `${formatDate(entry.at)}, ` : ""}${formatTime(entry.at)}`];
        return (
          <li key={entry.id} className="flex items-start gap-4 py-3.5">
            <span className={cn("w-16 shrink-0 text-right text-lg font-semibold tabular-nums", entry.change > 0 ? "text-brand" : entry.change < 0 ? "text-notice" : "text-muted-foreground")}>
              {entry.change > 0 && "+"}
              {formatQuantity(entry.change)}
            </span>
            <div className="min-w-0 pt-0.5">
              {product ? (
                <Link href={`/dashboard/products/${found.product.id}`} className="font-medium underline-offset-4 hover:underline">
                  {label}
                </Link>
              ) : (
                <p className="font-medium">{label}</p>
              )}
              <p className="text-pretty text-sm text-muted-foreground">{details.filter(Boolean).join(" · ")}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
