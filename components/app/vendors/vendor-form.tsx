"use client";

import { useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { sectionTitle } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { ProductPicker } from "@/components/app/vendors/product-picker";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, DialogCancel, Field, FormError, SelectField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { isGstin, stateName } from "@/lib/gstin";
import { TERM_DAYS, vendorSchema } from "@/lib/inventory/purchase-schema";
import { saveVendor, type Vendor } from "@/lib/inventory/purchases";
import { paiseToInput } from "@/lib/money";

const { form: text } = appText.vendors;

function startingValues(vendor?: Vendor): z.input<typeof vendorSchema> {
  if (!vendor) return { name: "", contact: "", phone: "", gstin: "", address: "", city: "", productIds: [], termDays: "15", opening: "", openingSide: "owe", upi: "", account: "", ifsc: "", note: "" };
  return {
    ...vendor,
    phone: vendor.phone.replace("+91", ""),
    termDays: String(vendor.termDays) as (typeof TERM_DAYS)[number],
    opening: vendor.opening ? paiseToInput(Math.abs(vendor.opening)) : "",
    openingSide: vendor.opening < 0 ? "advance" : "owe",
  };
}

function Group({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <section className="border-t border-border pt-7">
      <h2 className={sectionTitle}>{title}</h2>
      {lead && <p className="mt-1 text-sm text-muted-foreground">{lead}</p>}
      <div className="mt-5 grid gap-x-4 gap-y-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function VendorForm({ vendor, onClose, onSaved }: { vendor?: Vendor; onClose: () => void; onSaved?: (id: string) => void }) {
  const store = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, control, handleSubmit, formState } = useForm({ resolver: zodResolver(vendorSchema), defaultValues: startingValues(vendor) });
  const gstin = useWatch({ control, name: "gstin" }).trim().toUpperCase();
  const problems = formState.errors;

  const submit = handleSubmit((values) => {
    const outcome = saveVendor(store.state, values, vendor?.id);
    const problem = store.keep(outcome, `${values.name} ${text.saved}`);
    setError(problem);
    if (!outcome.ok) return;
    onClose();
    onSaved?.(outcome.id);
  });

  return (
    <Dialog size="medium" guard title={vendor ? text.editTitle : text.addTitle} lead={text.lead} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-9">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field id="vendor-name" autoComplete="off" maxLength={100} label={text.name} error={problems.name?.message} {...register("name")} />
          </div>
          <Field id="vendor-phone" type="tel" autoComplete="off" prefix="+91" label={text.phone} hint={text.phoneHint} optional error={problems.phone?.message} className="tabular-nums" {...register("phone")} />
          <Field id="vendor-contact" autoComplete="off" maxLength={80} label={text.contact} optional error={problems.contact?.message} {...register("contact")} />
          <Field id="vendor-city" autoComplete="off" maxLength={60} label={text.city} optional error={problems.city?.message} {...register("city")} />
          <Field id="vendor-address" autoComplete="off" maxLength={200} label={text.address} optional error={problems.address?.message} {...register("address")} />
          <div className="sm:col-span-2">
            <Field
              id="vendor-gstin"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={15}
              label={text.gstin}
              hint={isGstin(gstin) ? stateName(gstin) : text.gstinHint}
              optional
              error={problems.gstin?.message}
              className="uppercase tabular-nums tracking-wide"
              {...register("gstin")}
            />
          </div>
        </div>

        <Group title={text.money}>
          <SelectField id="vendor-term" label={text.term} hint={text.termHint} {...register("termDays")}>
            {TERM_DAYS.map((days) => (
              <option key={days} value={days}>
                {days === "0" ? text.termNow : `${days} ${text.termDays}`}
              </option>
            ))}
          </SelectField>
          <div>
            <Field id="vendor-opening" inputMode="decimal" autoComplete="off" prefix="₹" label={text.opening} hint={text.openingHint} optional error={problems.opening?.message} className="tabular-nums" {...register("opening")} />
            <div role="radiogroup" aria-label={text.opening} className="mt-3 flex flex-wrap gap-2 text-sm">
              {(["owe", "advance"] as const).map((side) => (
                <ChoicePill key={side} type="radio" value={side} {...register("openingSide")}>
                  {text[side]}
                </ChoicePill>
              ))}
            </div>
          </div>
        </Group>

        <section className="border-t border-border pt-7">
          <h2 className={sectionTitle}>{text.products}</h2>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">{text.productsHint}</p>
          <Controller
            control={control}
            name="productIds"
            render={({ field: { value, onChange } }) => (
              <>
                <ProductPicker id="vendor-products" whole chosen={new Set(value)} onPick={(id) => onChange([...value, id])} />
                <ul className="mt-3 flex flex-wrap gap-2">
                  {store.state.products
                    .filter((product) => value.includes(product.id))
                    .map((product) => (
                      <li key={product.id}>
                        <button
                          type="button"
                          aria-label={`${appText.sale.remove} ${product.name}`}
                          onClick={() => onChange(value.filter((id) => id !== product.id))}
                          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-secondary pl-4 pr-3 text-secondary-foreground"
                        >
                          {product.name}
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                </ul>
              </>
            )}
          />
        </section>

        <Group title={text.pay} lead={text.payHint}>
          <div className="sm:col-span-2">
            <Field id="vendor-upi" autoComplete="off" autoCapitalize="none" spellCheck={false} label={text.upi} optional error={problems.upi?.message} {...register("upi")} />
          </div>
          <Field id="vendor-account" inputMode="numeric" autoComplete="off" label={text.account} optional error={problems.account?.message} className="tabular-nums" {...register("account")} />
          <Field id="vendor-ifsc" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={11} label={text.ifsc} optional error={problems.ifsc?.message} className="uppercase tabular-nums" {...register("ifsc")} />
        </Group>

        <div className="border-t border-border pt-7">
          <Field id="vendor-note" autoComplete="off" maxLength={300} label={text.note} hint={text.noteHint} optional error={problems.note?.message} {...register("note")} />
        </div>
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" className="h-13 flex-1 text-base sm:flex-none sm:px-10">
            {text.save}
          </Button>
          <DialogCancel />
        </div>
      </form>
    </Dialog>
  );
}
