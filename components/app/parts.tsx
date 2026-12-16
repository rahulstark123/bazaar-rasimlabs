import Image from "next/image";
import type { ReactNode } from "react";
import { Goods } from "@/components/goods";
import { appText } from "@/data/content";
import type { Product } from "@/lib/inventory/model";
import { ONE, formatQuantity, type Unit } from "@/lib/inventory/quantity";
import { cn } from "@/lib/utils";

export function PageHeading({ title, lead, action }: { title: string; lead?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        <h1 className="font-display text-[2.5rem] leading-none tracking-[-0.02em] sm:text-6xl">{title}</h1>
        {lead && <p className="mt-3 max-w-xl text-pretty text-muted-foreground">{lead}</p>}
      </div>
      {action}
    </div>
  );
}

export const sectionTitle = "font-display text-2xl sm:text-3xl";

/** The owner's photo, a sample drawing, or the first letter. The name is always written next to it. */
export function ProductPicture({ product, className }: { product: Pick<Product, "name" | "good" | "photos">; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cobalt-50 font-display text-2xl text-cobalt-700", className)}>
      {product.photos.length ? (
        <Image src={product.photos[0]} alt="" fill unoptimized className="object-cover" />
      ) : product.good ? (
        <Goods name={product.good} className="h-[78%] w-auto" />
      ) : (
        product.name.charAt(0)
      )}
    </span>
  );
}

/** "12 pieces", "1 box", "2.5 kg". */
export const amount = (quantity: number, unit: Unit) => `${formatQuantity(quantity)} ${Math.abs(quantity) === ONE ? appText.units[unit] : appText.unitsMany[unit]}`;

export const LowBadge = () => <span className="rounded-full bg-sand-200 px-2.5 py-1 text-xs font-semibold text-cobalt-950">{appText.low}</span>;

export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-foreground/30 px-6 py-14 text-center">
      <p className="font-display text-2xl">{title}</p>
      <p className="mx-auto mt-2 max-w-sm text-pretty text-muted-foreground">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
