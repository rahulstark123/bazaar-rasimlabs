"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { WriteProduct } from "@/components/app/ai/write-product";
import { PhotoList } from "@/components/app/photo-list";
import { ProductAbout } from "@/components/app/product-about";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel, Field, FormError, SelectField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { newAbout, type Product } from "@/lib/inventory/model";
import { UNITS, formatQuantity } from "@/lib/inventory/quantity";
import { GST_RATES, productSchema } from "@/lib/inventory/schema";
import { paiseToInput } from "@/lib/money";
import { cn } from "@/lib/utils";

const { form: text, products: names, errors } = appText;
const EMPTY_VARIANT = { label: "", price: "", mrp: "", cost: "", sku: "", barcode: "", opening: "" };
/** Fields inside "More details". The panel opens by itself when one of them has a mistake. */
const DETAIL_FIELDS = ["category", "brand", "gst", "hsn", "lowAt", "batch", "expiry"] as const;

const plain = (quantity: number) => formatQuantity(quantity).replace(/,/g, "");

function startingValues(product?: Product): z.input<typeof productSchema> {
  if (!product) return { name: "", unit: "piece", category: "", brand: "", gst: "0", hsn: "", lowAt: "", batch: "", expiry: "", about: newAbout(), variants: [EMPTY_VARIANT] };
  const { name, unit, category, brand, hsn, batch } = product;
  return {
    name, unit, category, brand, hsn, batch,
    about: product.about,
    gst: String(product.gst) as (typeof GST_RATES)[number],
    lowAt: plain(product.lowAt),
    expiry: product.expiry ?? "",
    variants: product.variants.map((variant) => ({ ...variant, price: paiseToInput(variant.price), mrp: paiseToInput(variant.mrp), cost: paiseToInput(variant.cost), opening: "" })),
  };
}

function PanelButton({ open, onClick, controls, title, hint }: { open: boolean; onClick: () => void; controls: string; title: string; hint: string }) {
  return (
    <button type="button" aria-expanded={open} aria-controls={controls} onClick={onClick} className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left">
      <span>
        <span className="block text-lg font-medium">{title}</span>
        <span className="block text-sm text-muted-foreground">{hint}</span>
      </span>
      <ChevronDown className={cn("size-5 shrink-0 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden="true" />
    </button>
  );
}

/** Adds a product, or edits one. Name, price and quantity are enough; the rest waits under "More details". */
export function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const store = useStore();
  const [photos, setPhotos] = useState(product?.photos ?? []);
  const [savingPhotos, setSavingPhotos] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const form = useForm({ resolver: zodResolver(productSchema), defaultValues: startingValues(product) });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "variants", keyName: "key" });
  const name = useWatch({ control: form.control, name: "name" });
  const problems = form.formState.errors;
  const many = fields.length > 1;
  const shop = store.state.shops.find((item) => item.id === store.shopId);

  const submit = form.handleSubmit(
    async ({ gst, expiry, ...values }) => {
      setError(null);
      const saved = await store.keep("saveProduct", { productId: product?.id, shopId: store.shopId, product: { ...values, gst: Number(gst), expiry: expiry || null, photos } }, `${values.name} ${text.saved}`);
      if (saved.ok) onClose();
      else setError(saved.message);
    },
    (found) => {
      if (found.about) setAboutOpen(true);
      const aboveMrp = Array.isArray(found.variants) && found.variants[0]?.price?.message === errors.aboveMrp;
      const inVariant = !many && Array.isArray(found.variants) && found.variants.some((item) => item?.mrp || item?.cost || item?.sku || item?.barcode);
      if (inVariant || (!many && aboveMrp) || DETAIL_FIELDS.some((field) => found[field])) setMoreOpen(true);
    },
  );

  const money = { inputMode: "decimal", autoComplete: "off", prefix: "₹", className: "tabular-nums" } as const;
  const costAndMrp = (index: number) => (
    <>
      <Field id={`mrp-${index}`} label={names.mrp} hint={many ? undefined : text.mrpHint} optional error={problems.variants?.[index]?.mrp?.message} {...money} {...form.register(`variants.${index}.mrp`)} />
      <Field id={`cost-${index}`} label={names.cost} hint={many ? undefined : text.costHint} optional error={problems.variants?.[index]?.cost?.message} {...money} {...form.register(`variants.${index}.cost`)} />
    </>
  );

  return (
    <Dialog size="medium" guard title={product ? text.editTitle : text.addTitle} lead={product ? text.quantityNote : text.lead} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-6">
        <PhotoList photos={photos} onChange={setPhotos} onBusy={setSavingPhotos} />
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-[minmax(0,1fr)_12rem]">
          <Field id="product-name" autoComplete="off" maxLength={100} label={text.name} error={problems.name?.message} {...form.register("name")} />
          <SelectField id="unit" label={text.unit} {...form.register("unit")}>
            {UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {appText.units[unit]}
              </option>
            ))}
          </SelectField>
        </div>

        <WriteProduct form={form} onWritten={() => setAboutOpen(true)} />

        {fields.map((field, index) => {
          const wrong = problems.variants?.[index];
          return (
            <fieldset key={field.key} className={cn("min-w-0", many && "rounded-2xl border border-border bg-card p-4 sm:p-5")}>
              <legend className="sr-only">{many ? `${text.optionLabel} ${index + 1}` : name || text.addTitle}</legend>
              <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                {many && (
                  <div className="col-span-2 flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <Field id={`label-${index}`} autoComplete="off" label={text.optionLabel} error={wrong?.label?.message} {...form.register(`variants.${index}.label`)} />
                    </div>
                    {/* Saved options keep their history, so only new ones can be removed. */}
                    {!field.id && (
                      <button type="button" aria-label={`${text.removeOption} (${index + 1})`} onClick={() => remove(index)} className="mt-9 inline-flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07]">
                        <Trash2 className="size-5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
                <Field id={`price-${index}`} label={text.price} error={wrong?.price?.message} {...money} {...form.register(`variants.${index}.price`)} />
                {!field.id && (
                  <Field
                    id={`opening-${index}`}
                    inputMode="decimal"
                    autoComplete="off"
                    label={text.quantity}
                    hint={index === 0 ? `${text.inShop} ${shop?.name}` : undefined}
                    error={wrong?.opening?.message}
                    className="tabular-nums"
                    {...form.register(`variants.${index}.opening`)}
                  />
                )}
                {many && costAndMrp(index)}
              </div>
            </fieldset>
          );
        })}
        <Button type="button" variant="secondary" onClick={() => append(EMPTY_VARIANT)} className="justify-self-start">
          <Plus aria-hidden="true" />
          {many ? text.addOption : text.sizes}
        </Button>

        <div className="border-y border-border">
          <PanelButton open={moreOpen} onClick={() => setMoreOpen(!moreOpen)} controls="more-details" title={text.more} hint={text.moreHint} />
          <div id="more-details" hidden={!moreOpen} className="pb-6 pt-2">
            <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
              {!many && costAndMrp(0)}
              <Field id="category" list="categories" autoComplete="off" label={names.category} optional error={problems.category?.message} {...form.register("category")} />
              <datalist id="categories">
                {[...new Set(store.state.products.map((item) => item.category))].map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
              <Field id="brand" autoComplete="off" label={names.brand} optional error={problems.brand?.message} {...form.register("brand")} />
              <SelectField id="gst" label={names.gst} hint={text.gstHint} {...form.register("gst")}>
                {GST_RATES.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}%
                  </option>
                ))}
              </SelectField>
              <Field id="hsn" inputMode="numeric" autoComplete="off" label={names.hsn} optional error={problems.hsn?.message} {...form.register("hsn")} />
              {!many && (
                <>
                  <Field id="sku" autoComplete="off" label={names.sku} optional {...form.register("variants.0.sku")} />
                  <Field id="barcode" inputMode="numeric" autoComplete="off" label={names.barcode} optional {...form.register("variants.0.barcode")} />
                </>
              )}
              <Field id="batch" autoComplete="off" label={names.batch} optional {...form.register("batch")} />
              <Field id="expiry" type="date" label={names.expiry} optional {...form.register("expiry")} />
              <Field id="low-at" inputMode="decimal" autoComplete="off" label={names.lowAt} hint={text.lowHint} optional error={problems.lowAt?.message} {...form.register("lowAt")} />
            </div>
          </div>
        </div>

        <div className="-mt-6 border-b border-border">
          <PanelButton open={aboutOpen} onClick={() => setAboutOpen(!aboutOpen)} controls="about-product" title={text.about} hint={text.aboutHint} />
          <div id="about-product" hidden={!aboutOpen} className="pb-6 pt-2">
            <ProductAbout form={form} />
          </div>
        </div>

        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={savingPhotos} className="h-13 flex-1 text-base sm:flex-none sm:px-10">
            {product ? text.saveChanges : text.save}
          </Button>
          <DialogCancel />
        </div>
      </form>
    </Dialog>
  );
}
