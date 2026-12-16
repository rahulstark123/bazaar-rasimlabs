"use client";

import { X } from "lucide-react";
import { useFormContext, useWatch, type FieldArrayWithId } from "react-hook-form";
import { ProductPicture, amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Field, SelectField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { findVariant, variantName } from "@/lib/inventory/model";
import { BILL_GST, readLine, type PurchaseMode, type PurchaseValues } from "@/lib/inventory/purchase-schema";
import { landedCost, lineAmounts } from "@/lib/inventory/purchases";
import { ONE } from "@/lib/inventory/quantity";
import { formatPaise } from "@/lib/money";
import { cn } from "@/lib/utils";

const { purchase: text } = appText.vendors;

function Line({ index, mode, onRemove }: { index: number; mode: PurchaseMode; onRemove: () => void }) {
  const { state, stock } = useStore();
  const { register, control, formState } = useFormContext<PurchaseValues>();
  const [line, shopId, gstMode] = useWatch({ control, name: [`lines.${index}`, "shopId", "gstMode"] });
  const found = line && findVariant(state.products, line.variantId);
  if (!found) return null;

  const { product, variant } = found;
  const name = variantName(product, variant);
  const wrong = formState.errors.lines?.[index];
  const read = readLine(line);
  const { total } = lineAmounts(read, mode === "order" ? "none" : gstMode);
  const cost = mode === "bill" && read.rate > 0 ? landedCost(read, gstMode) : null;
  const dearer = cost !== null && variant.cost !== null && cost > variant.cost;
  const numeric = { inputMode: "decimal", autoComplete: "off", className: "tabular-nums" } as const;
  const id = (field: string) => `line-${index}-${field}`;

  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-3.5">
        <ProductPicture product={product} className="size-11 text-xl" />
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug">{name}</p>
          <p className="text-sm tabular-nums text-muted-foreground">
            {amount(stock(variant.id, shopId), product.unit)} {text.have}
          </p>
        </div>
        <button type="button" aria-label={`${text.remove} ${name}`} onClick={onRemove} className="-mr-2 -mt-1.5 inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07]">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className={cn("mt-4 grid grid-cols-6 gap-x-3 gap-y-4", mode !== "order" && "sm:grid-cols-5")}>
        <div className={cn("col-span-3", mode !== "order" && "sm:col-span-1")}>
          <Field id={id("quantity")} label={`${text.quantity}, ${appText.unitsMany[product.unit]}`} error={wrong?.quantity?.message} {...numeric} {...register(`lines.${index}.quantity`)} />
        </div>
        <div className={cn("col-span-3", mode !== "order" && "sm:col-span-1")}>
          <Field id={id("rate")} prefix="₹" label={text.rate} optional={mode === "order"} error={wrong?.rate?.message} {...numeric} {...register(`lines.${index}.rate`)} />
        </div>
        {mode !== "order" && (
          <>
            {mode === "bill" && (
              <div className="col-span-2 sm:col-span-1">
                <Field id={id("free")} label={text.free} error={wrong?.free?.message} {...numeric} {...register(`lines.${index}.free`)} aria-required={false} />
              </div>
            )}
            <div className="col-span-2 sm:col-span-1">
              <Field id={id("discount")} label={text.discount} error={wrong?.discount?.message} {...numeric} {...register(`lines.${index}.discount`)} aria-required={false} />
            </div>
            {gstMode !== "none" && (
              <div className="col-span-2 sm:col-span-1">
                <SelectField id={id("gst")} label={text.lineGst} className="pl-3 pr-8" {...register(`lines.${index}.gst`)}>
                  {BILL_GST.map((rate) => (
                    <option key={rate} value={rate}>
                      {rate}%
                    </option>
                  ))}
                </SelectField>
              </div>
            )}
          </>
        )}
      </div>
      <div className="mt-3 flex items-end justify-between gap-4 tabular-nums">
        <p className={cn("text-sm", dearer ? "font-medium text-notice" : "text-muted-foreground")}>
          {cost !== null && (
            <>
              {text.cost} {formatPaise(cost)}
              {variant.cost !== null && variant.cost !== cost && `, ${text.costWas} ${formatPaise(variant.cost)}`}
              {cost > variant.price && (
                <span className="block text-red-700 dark:text-red-300">
                  {text.aboveSelling} {formatPaise(variant.price)}.
                </span>
              )}
            </>
          )}
        </p>
        <p className="shrink-0 text-lg font-semibold">{formatPaise(total)}</p>
      </div>
    </li>
  );
}

export const PurchaseLines = ({ fields, mode, onRemove }: { fields: FieldArrayWithId<PurchaseValues, "lines">[]; mode: PurchaseMode; onRemove: (index: number) => void }) => (
  <ul className="grid gap-3">
    {fields.map((field, index) => (
      <Line key={field.id} index={index} mode={mode} onRemove={() => onRemove(index)} />
    ))}
  </ul>
);

/** One whole unit more than needed is better than running out, so suggestions are rounded up. */
export const suggestedQuantity = (have: number, lowAt: number) => String(Math.max(Math.ceil((lowAt * 3 - have) / ONE), 1));
