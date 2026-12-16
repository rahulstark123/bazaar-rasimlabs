"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, Field, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { paymentSchema } from "@/lib/inventory/purchase-schema";
import { PAY_MODES, isOverdue, payVendor, sumDues, vendorBalance, vendorDues, type PayMode, type Vendor } from "@/lib/inventory/purchases";
import { daysAgoKey } from "@/lib/inventory/time";
import { formatPaise, paiseToInput, parseRupees } from "@/lib/money";

const { pay: text, modes } = appText.vendors;

/** Writes down a payment made outside Bazaar, and shows what is left before saving. */
export function PaymentDialog({ vendor, bill, onClose }: { vendor: Vendor; bill?: { id: string; left: number }; onClose: () => void }) {
  const store = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, control, handleSubmit, setValue, formState } = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: bill ? paiseToInput(bill.left) : "", mode: (vendor.upi ? "upi" : "cash") as PayMode, date: daysAgoKey(0), reference: "" },
  });
  const [typed, mode] = useWatch({ control, name: ["amount", "mode"] });
  const balance = vendorBalance(store.state, vendor.id);
  const late = sumDues(vendorDues(store.state, vendor.id).filter(isOverdue));
  const left = balance - (parseRupees(typed) ?? 0);
  const problems = formState.errors;

  const submit = handleSubmit((values) => {
    const problem = store.keep(payVendor(store.state, { ...values, vendorId: vendor.id, billId: bill?.id ?? null }, store.actor()), `${text.saved} ${formatPaise(values.amount)}`);
    setError(problem);
    if (!problem) onClose();
  });
  const fill = (paise: number) => setValue("amount", paiseToInput(paise), { shouldValidate: formState.isSubmitted });

  return (
    <Dialog title={text.title} onClose={onClose}>
      <p className="mt-2 text-muted-foreground">
        <strong className="font-semibold text-foreground">{vendor.name}.</strong> {text.lead}
      </p>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-6">
        <div>
          <Field id="pay-amount" inputMode="decimal" autoComplete="off" prefix="₹" label={text.amount} error={problems.amount?.message} className="h-15 text-2xl font-semibold tabular-nums" {...register("amount")} />
          <div className="mt-2.5 flex flex-wrap gap-2 tabular-nums">
            {bill && (
              <Button type="button" variant="secondary" onClick={() => fill(bill.left)}>
                {text.thisBill} {formatPaise(bill.left)}
              </Button>
            )}
            {balance > 0 && balance !== bill?.left && (
              <Button type="button" variant="secondary" onClick={() => fill(balance)}>
                {text.all} {formatPaise(balance)}
              </Button>
            )}
            {!bill && late > 0 && late < balance && (
              <Button type="button" variant="secondary" onClick={() => fill(late)}>
                {text.lateOnly} {formatPaise(late)}
              </Button>
            )}
          </div>
          <p aria-live="polite" className="mt-3 tabular-nums">
            <span className="text-muted-foreground">{left < 0 ? text.afterAdvance : text.after}</span> <strong className="font-semibold">{formatPaise(Math.abs(left))}</strong>
          </p>
          <p className="text-sm text-muted-foreground">{bill ? text.thisFirst : text.oldest}</p>
        </div>
        <fieldset>
          <legend className="font-medium">{text.mode}</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {PAY_MODES.map((value) => (
              <ChoicePill key={value} type="radio" value={value} {...register("mode")}>
                {modes[value]}
              </ChoicePill>
            ))}
          </div>
          {mode === "upi" && vendor.upi && <p className="wrap-anywhere mt-2.5 text-sm text-muted-foreground">{vendor.upi}</p>}
          {mode === "bank" && vendor.account && <p className="mt-2.5 text-sm tabular-nums text-muted-foreground">{`${vendor.account}, ${vendor.ifsc}`}</p>}
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="pay-date" type="date" max={daysAgoKey(0)} label={text.date} error={problems.date?.message} {...register("date")} />
          <Field id="pay-reference" autoComplete="off" maxLength={60} label={text.reference[mode]} optional error={problems.reference?.message} {...register("reference")} />
        </div>
        <FormError message={error} />
        <Button type="submit" className="h-13 text-base">
          {text.save}
        </Button>
      </form>
    </Dialog>
  );
}
