"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, Field, FormError, SelectField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { newAbout, saveProduct } from "@/lib/inventory/model";
import { UNITS } from "@/lib/inventory/quantity";
import { productSchema } from "@/lib/inventory/schema";

const { form: labels, vendors } = appText;
const { purchase: text } = vendors;

/** Adds a product the vendor brought for the first time, without leaving the bill. */
export function QuickProduct({ name, shopId, onAdded, onClose }: { name: string; shopId: string; onAdded: (variantId: string) => void; onClose: () => void }) {
  const store = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: { name, unit: "piece", category: "", brand: "", gst: "0", hsn: "", lowAt: "", batch: "", expiry: "", about: newAbout(), variants: [{ label: "", price: "", mrp: "", cost: "", sku: "", barcode: "", opening: "" }] },
  });
  const submit = handleSubmit(({ gst, expiry, ...values }) => {
    const outcome = saveProduct(store.state, { ...values, gst: Number(gst), expiry: expiry || null, photos: [] }, shopId, store.actor());
    const problem = store.keep(outcome, `${values.name} ${labels.saved}`);
    setError(problem);
    if (!outcome.ok) return;
    onAdded(outcome.state.products.find((product) => product.id === outcome.id)!.variants[0].id);
    onClose();
  });
  return (
    <Dialog title={text.newProduct} onClose={onClose}>
      <p className="mt-2 text-muted-foreground">{text.newProductText}</p>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="quick-name" autoComplete="off" maxLength={100} label={labels.name} error={formState.errors.name?.message} {...register("name")} />
        <div className="grid grid-cols-2 gap-4">
          <SelectField id="quick-unit" label={labels.unit} {...register("unit")}>
            {UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {appText.units[unit]}
              </option>
            ))}
          </SelectField>
          <Field id="quick-price" inputMode="decimal" autoComplete="off" prefix="₹" label={labels.price} error={formState.errors.variants?.[0]?.price?.message} className="tabular-nums" {...register("variants.0.price")} />
        </div>
        <FormError message={error} />
        <Button type="submit" className="h-13 text-base">
          {text.addToList}
        </Button>
      </form>
    </Dialog>
  );
}
