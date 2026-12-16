"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Plus } from "lucide-react";
import { FormProvider, useFieldArray, useForm, useWatch } from "react-hook-form";
import { sectionTitle } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { ProductPicker } from "@/components/app/vendors/product-picker";
import { PurchaseLines, suggestedQuantity } from "@/components/app/vendors/purchase-lines";
import { QuickProduct } from "@/components/app/vendors/quick-product";
import { VendorForm } from "@/components/app/vendors/vendor-form";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, Field, FieldError, FormError, SelectField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { findVariant, lowStock, variantName, type State } from "@/lib/inventory/model";
import { BILL_GST, purchaseSchema, readLine, type PurchaseLineValues, type PurchaseMode, type PurchaseValues } from "@/lib/inventory/purchase-schema";
import { GST_MODES, PAY_MODES, billTotals, dueDate, lastBought, payVendor, receivedOn, saveBill, saveOrder, type Order } from "@/lib/inventory/purchases";
import { allowsDecimals, formatQuantity, lineTotal } from "@/lib/inventory/quantity";
import { daysAgoKey } from "@/lib/inventory/time";
import { formatPaise, paiseToInput, parseRupees } from "@/lib/money";
import { readPhoto } from "@/lib/photo";

const { purchase: text, modes } = appText.vendors;
const { errors } = appText;
const plain = (quantity: number) => formatQuantity(quantity).replace(/,/g, "");

/** A new line starts from the last bill for that product, because rates rarely change much. */
function newLine(state: State, variantId: string, vendorId: string, mode: PurchaseMode, quantity = "", orderRate: number | null = null): PurchaseLineValues {
  const found = findVariant(state.products, variantId);
  const last = lastBought(state, variantId, vendorId)?.line;
  const rate = orderRate ?? last?.rate ?? (mode === "order" ? (found?.variant.cost ?? null) : null);
  const gst = String(last?.gst ?? found?.product.gst ?? 0);
  return {
    variantId,
    quantity,
    free: "",
    rate: paiseToInput(rate),
    discount: last?.discount ? paiseToInput(last.discount) : "",
    gst: BILL_GST.find((value) => value === gst) ?? "0",
  };
}

function startingValues(state: State, mode: PurchaseMode, shopId: string, vendorId: string, order?: Order): PurchaseValues {
  const today = daysAgoKey(0);
  const vendor = state.vendors.find((item) => item.id === (order?.vendorId ?? vendorId));
  const received = order && mode === "bill" ? receivedOn(state, order.id) : new Map<string, number>();
  return {
    vendorId: vendor?.id ?? "",
    shopId: order?.shopId ?? shopId,
    number: "",
    date: today,
    due: mode === "order" ? (order?.expected ?? "") : dueDate(today, vendor),
    gstMode: vendor?.gstin ? "extra" : "none",
    withItems: true,
    amount: "",
    lines: (order?.lines ?? []).flatMap((line) => {
      const left = line.quantity - (received.get(line.variantId) ?? 0);
      return left > 0 ? [newLine(state, line.variantId, order!.vendorId, mode, plain(left), line.rate)] : [];
    }),
    charges: "",
    discount: "",
    round: true,
    updateCost: true,
    paid: "",
    payMode: "cash",
    note: mode === "order" ? (order?.note ?? "") : "",
  };
}

/** One form for an order, a bill and a return, because all three are a vendor, a shop and a list of goods. */
export function PurchaseForm({ mode, vendorId, orderId, onClose, onSaved }: { mode: PurchaseMode; vendorId?: string; orderId?: string; onClose: () => void; onSaved: (id: string) => void }) {
  const store = useStore();
  const { state } = store;
  const order = state.orders.find((item) => item.id === orderId);
  const isOrder = mode === "order";

  const form = useForm<PurchaseValues, unknown, ReturnType<ReturnType<typeof purchaseSchema>["parse"]>>({
    resolver: zodResolver(purchaseSchema(mode, (variantId) => !allowsDecimals(findVariant(state.products, variantId)?.product.unit ?? "piece"))),
    defaultValues: startingValues(state, mode, store.shopId, vendorId ?? "", order),
  });
  const { register, control, setValue, getValues, formState } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const values = useWatch({ control }) as PurchaseValues;
  const problems = formState.errors;

  const [error, setError] = useState<string | null>(null);
  const [newVendor, setNewVendor] = useState<string | null>(null);
  const [addingVendor, setAddingVendor] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string>();
  const [photoError, setPhotoError] = useState<string>();

  const vendor = state.vendors.find((item) => item.id === values.vendorId);
  const chosen = new Set(values.lines.map((line) => line.variantId));
  const usual = state.products
    .filter((product) => vendor?.productIds.includes(product.id))
    .flatMap((product) => product.variants.map((variant) => ({ id: variant.id, name: variantName(product, variant) })))
    .filter((item) => !chosen.has(item.id));
  const low = isOrder ? lowStock(state, store.index, values.shopId).filter((row) => vendor?.productIds.includes(row.product.id) && !chosen.has(row.variant.id)) : [];

  const lines = values.lines.map(readLine);
  const sums = billTotals(lines, values.gstMode, { charges: parseRupees(values.charges) ?? 0, discount: parseRupees(values.discount) ?? 0, round: values.round });
  const total = isOrder ? lines.reduce((sum, line) => sum + lineTotal(line.rate, line.quantity), 0) : values.withItems ? sums.total : (parseRupees(values.amount) ?? 0);

  const addLine = (variantId: string, quantity?: string) => append(newLine(state, variantId, getValues("vendorId"), mode, quantity), { focusName: `lines.${fields.length}.quantity` });

  function changeVendor(vendorId: string) {
    const next = state.vendors.find((item) => item.id === vendorId);
    setValue("gstMode", next?.gstin ? "extra" : "none");
    if (mode === "bill") setValue("due", dueDate(getValues("date"), next));
  }

  // A vendor added from here is chosen once the list has it.
  useEffect(() => {
    const added = state.vendors.find((item) => item.id === newVendor);
    if (!added) return;
    setValue("vendorId", added.id, { shouldValidate: true });
    setValue("gstMode", added.gstin ? "extra" : "none");
    if (mode === "bill") setValue("due", dueDate(getValues("date"), added));
  }, [newVendor, state.vendors, mode, setValue, getValues]);

  const submit = form.handleSubmit((input) => {
    setError(null);
    const { vendorId, shopId, due, note } = input;
    const actor = store.actor();
    let outcome = isOrder
      ? saveOrder(state, { vendorId, shopId, expected: due || null, note, lines: input.lines.map(({ variantId, quantity, rate }) => ({ variantId, quantity, rate: rate || null })) }, actor, order?.id)
      : saveBill(state, { ...input, kind: mode, due: mode === "return" ? input.date : due, orderId: mode === "bill" ? (order?.id ?? null) : null, lines: input.withItems ? input.lines.map((line) => (input.gstMode === "none" ? { ...line, gst: 0 } : line)) : [], photo }, actor);
    const id = outcome.ok ? outcome.id : "";
    if (outcome.ok && mode === "bill" && input.paid > 0) {
      outcome = payVendor(outcome.state, { vendorId, billId: id, amount: input.paid, mode: input.payMode, date: input.date, reference: "" }, actor);
    }
    const problem = store.keep(outcome, text.saved[mode]);
    if (!outcome.ok) {
      const { variantId, error: code } = outcome;
      const index = input.lines.findIndex((line) => line.variantId === variantId);
      if (index >= 0) return form.setError(`lines.${index}.quantity`, { message: problem! }, { shouldFocus: true });
      if (code === "billTwice") return form.setError("number", { message: problem! }, { shouldFocus: true });
      return setError(problem);
    }
    onClose();
    onSaved(id);
  });

  async function choosePhoto(file?: File) {
    if (!file) return;
    const small = await readPhoto(file, 1400);
    setPhotoError(small ? undefined : errors.photo);
    if (small) setPhoto(small);
  }

  const money = { inputMode: "decimal", autoComplete: "off", prefix: "₹", className: "tabular-nums" } as const;
  const title = isOrder && order ? text.editOrder : text.titles[mode];

  return (
    <Dialog size="large" guard title={title} lead={mode === "bill" && order ? `${text.receiving} ${order.number}. ${text.leads.bill}` : text.leads[mode]} onClose={onClose}>
    <FormProvider {...form}>
      <form noValidate onSubmit={submit} className="mt-6 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-9">
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            <div>
              <SelectField id="purchase-vendor" label={text.vendor} error={problems.vendorId?.message} {...register("vendorId", { onChange: (event) => changeVendor(event.target.value) })}>
                <option value="">{text.chooseVendor}</option>
                {state.vendors.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </SelectField>
              {!vendor && (
                <button type="button" onClick={() => setAddingVendor(true)} className="inline-flex cursor-pointer min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
                  {text.newVendor}
                </button>
              )}
            </div>
            <SelectField id="purchase-shop" label={text.shops[mode]} {...register("shopId")}>
              {state.shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.name}
                </option>
              ))}
            </SelectField>
            {isOrder ? (
              <Field id="purchase-due" type="date" min={daysAgoKey(0)} label={text.expected} optional error={problems.due?.message} {...register("due")} />
            ) : (
              <>
                <div className="sm:col-span-2">
                  <Field id="purchase-number" autoComplete="off" maxLength={40} label={mode === "bill" ? text.number : text.returnNumber} hint={mode === "bill" ? text.numberHint : undefined} optional error={problems.number?.message} {...register("number")} />
                </div>
                <div className="grid grid-cols-2 gap-4 sm:col-span-2">
                  <Field
                    id="purchase-date"
                    type="date"
                    max={daysAgoKey(0)}
                    label={mode === "bill" ? text.date : text.returnDate}
                    error={problems.date?.message}
                    {...register("date", { onChange: (event) => event.target.value && setValue("due", dueDate(event.target.value, vendor)) })}
                  />
                  {mode === "bill" && <Field id="purchase-due" type="date" label={text.due} error={problems.due?.message} {...register("due")} />}
                </div>
              </>
            )}
          </div>

          {mode === "bill" && !order && (
            <fieldset>
              <legend className="font-medium">{text.how}</legend>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {[true, false].map((withItems) => (
                  <ChoicePill key={String(withItems)} type="radio" name="with-items" checked={values.withItems === withItems} onChange={() => setValue("withItems", withItems)}>
                    {withItems ? text.withItems : text.onlyAmount}
                  </ChoicePill>
                ))}
              </div>
            </fieldset>
          )}

          {values.withItems ? (
            <section>
              <h2 className={sectionTitle}>{text.goods}</h2>
              {!isOrder && (
                <fieldset className="mt-4">
                  <legend className="font-medium">{text.gst}</legend>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {GST_MODES.map((value) => (
                      <ChoicePill key={value} type="radio" value={value} {...register("gstMode")}>
                        {text.gstModes[value]}
                      </ChoicePill>
                    ))}
                  </div>
                </fieldset>
              )}
              <div className="mt-5 grid gap-4">
                {fields.length > 0 && <PurchaseLines fields={fields} mode={mode} onRemove={remove} />}
                <ProductPicker id="purchase-find" chosen={chosen} shopId={values.shopId} onPick={addLine} onCreate={mode === "return" ? undefined : setCreating} />
                <FieldError id="lines-error" message={problems.lines?.root?.message ?? problems.lines?.message} />
                {low.length > 0 && (
                  <Button type="button" className="justify-self-start" onClick={() => append(low.map((row) => newLine(state, row.variant.id, values.vendorId, mode, suggestedQuantity(row.quantity, row.product.lowAt))))}>
                    <Plus aria-hidden="true" />
                    {text.addLow} ({low.length})
                  </Button>
                )}
                {usual.length > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground">{text.sells}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {usual.map((item) => (
                        <Button key={item.id} type="button" variant="secondary" onClick={() => addLine(item.id)}>
                          <Plus aria-hidden="true" />
                          {item.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          ) : (
            <Field id="purchase-amount" label={text.amount} hint={text.onlyAmountText} error={problems.amount?.message} {...money} {...register("amount")} />
          )}

          <div className="grid gap-5">
            {!isOrder && (
              <div>
                <label className="relative flex min-h-16 cursor-pointer items-center gap-4 overflow-hidden rounded-2xl border border-dashed border-foreground/45 bg-card p-3 font-medium has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring">
                  <input type="file" accept="image/*" className="sr-only" onChange={(event) => choosePhoto(event.target.files?.[0])} />
                  {photo ? (
                    <span className="relative size-16 overflow-hidden rounded-lg">
                      <Image src={photo} alt={text.photoAlt} fill unoptimized className="object-cover" />
                    </span>
                  ) : (
                    <Camera className="ml-2 size-6 text-brand" aria-hidden="true" />
                  )}
                  {photo ? text.photoChange : text.photo}
                </label>
                <FieldError id="bill-photo-error" message={photoError} />
              </div>
            )}
            <Field id="purchase-note" autoComplete="off" maxLength={300} label={isOrder ? text.noteForOrder : text.note} optional error={problems.note?.message} {...register("note")} />
          </div>
        </div>

        <section aria-label={text.total} className="grid gap-5 rounded-3xl border border-border bg-card p-5 sm:p-6 lg:sticky lg:top-24">
          {!isOrder && values.withItems && (
            <>
              <dl className="grid gap-2 tabular-nums">
                {[
                  [text.subtotal, sums.taxable],
                  [text.lineGst, sums.tax],
                  [text.roundOff, sums.roundOff],
                ].map(([label, value]) =>
                  value === 0 && label !== text.subtotal ? null : (
                    <div key={label} className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd>{formatPaise(Number(value))}</dd>
                    </div>
                  ),
                )}
              </dl>
              <Field id="purchase-charges" label={text.charges} error={problems.charges?.message} {...money} {...register("charges")} aria-required={false} />
              <Field id="purchase-discount" label={text.billDiscount} error={problems.discount?.message} {...money} {...register("discount")} aria-required={false} />
              <div>
                <label className="flex min-h-11 cursor-pointer items-center gap-3.5">
                  <input type="checkbox" className="size-5 shrink-0 accent-brand" {...register("round")} />
                  {text.round}
                </label>
                {mode === "bill" && (
                  <label className="flex min-h-11 cursor-pointer items-center gap-3.5">
                    <input type="checkbox" className="size-5 shrink-0 accent-brand" {...register("updateCost")} />
                    {text.updateCost}
                  </label>
                )}
              </div>
            </>
          )}
          <div className="flex items-baseline justify-between gap-4 border-t-2 border-foreground pt-4">
            <span className="font-medium">{isOrder ? text.about : text.total}</span>
            <span aria-live="polite" className="font-display text-5xl leading-none tabular-nums">
              {formatPaise(total)}
            </span>
          </div>
          {isOrder && <p className="-mt-2 text-sm text-muted-foreground">{text.aboutText}</p>}
          {mode === "bill" && (
            <div>
              <Field id="purchase-paid" label={text.paid} hint={text.paidHint} error={problems.paid?.message} {...money} {...register("paid")} aria-required={false} />
              {total > 0 && (
                <Button type="button" variant="secondary" className="mt-2.5 tabular-nums" onClick={() => setValue("paid", paiseToInput(total))}>
                  {appText.vendors.pay.all} {formatPaise(total)}
                </Button>
              )}
              {values.paid && (
                <div role="radiogroup" aria-label={appText.vendors.pay.mode} className="mt-3 flex flex-wrap gap-2 text-sm">
                  {PAY_MODES.map((value) => (
                    <ChoicePill key={value} type="radio" value={value} {...register("payMode")}>
                      {modes[value]}
                    </ChoicePill>
                  ))}
                </div>
              )}
            </div>
          )}
          <FormError message={error} />
          <Button type="submit" className="h-14 text-base">
            {text.save[mode]}
          </Button>
        </section>
      </form>
      {creating !== null && <QuickProduct name={creating} shopId={values.shopId} onAdded={(variantId) => append({ variantId, quantity: "", free: "", rate: "", discount: "", gst: "0" })} onClose={() => setCreating(null)} />}
      {addingVendor && (
        <VendorForm
          onClose={() => setAddingVendor(false)}
          onSaved={setNewVendor}
        />
      )}
    </FormProvider>
    </Dialog>
  );
}
