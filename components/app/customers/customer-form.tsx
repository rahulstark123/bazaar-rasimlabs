"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, DialogCancel, Field, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { customerSchema } from "@/lib/inventory/customer-schema";
import { type Customer } from "@/lib/inventory/customers";
import { paiseToInput } from "@/lib/money";

const { form: text } = appText.customers;

export function CustomerForm({ customer, startName = "", onSaved, onClose }: { customer?: Customer; startName?: string; onSaved?: (id: string) => void; onClose: () => void }) {
  const { keep } = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setError: mark, formState } = useForm({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: customer?.name ?? startName,
      phone: customer?.phone.replace("+91", "") ?? "",
      address: customer?.address ?? "",
      note: customer?.note ?? "",
      opening: customer?.opening ? paiseToInput(Math.abs(customer.opening)) : "",
      side: customer && customer.opening < 0 ? ("ahead" as const) : ("owes" as const),
    },
  });
  const problems = formState.errors;
  const submit = handleSubmit(async (values) => {
    setError(null);
    const saved = await keep("saveCustomer", { customerId: customer?.id, ...values }, `${values.name} ${text.saved}`);
    if (saved.ok) {
      onClose();
      onSaved?.(saved.id);
    } else if (saved.error === "customerTwice") mark("phone", { message: saved.message }, { shouldFocus: true });
    else setError(saved.message);
  });
  return (
    <Dialog guard title={customer ? text.editTitle : text.addTitle} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="customer-name" autoComplete="off" maxLength={80} label={text.name} error={problems.name?.message} {...register("name")} />
        <Field id="customer-phone" type="tel" autoComplete="off" prefix="+91" label={text.phone} hint={text.phoneHint} optional error={problems.phone?.message} className="tabular-nums" {...register("phone")} />
        <Field id="customer-address" autoComplete="off" maxLength={160} label={text.address} optional error={problems.address?.message} {...register("address")} />
        <div>
          <Field id="customer-opening" inputMode="decimal" autoComplete="off" prefix="₹" label={text.openingSide} hint={text.openingHint} optional error={problems.opening?.message} className="tabular-nums" {...register("opening")} />
          <div role="radiogroup" aria-label={text.openingSide} className="mt-3 flex flex-wrap gap-2">
            <ChoicePill type="radio" value="owes" {...register("side")}>
              {text.opening}
            </ChoicePill>
            <ChoicePill type="radio" value="ahead" {...register("side")}>
              {text.openingAhead}
            </ChoicePill>
          </div>
        </div>
        <Field id="customer-note" autoComplete="off" maxLength={200} label={text.note} optional error={problems.note?.message} {...register("note")} />
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" className="h-13 flex-1 text-base">
            {text.save}
          </Button>
          <DialogCancel />
        </div>
      </form>
    </Dialog>
  );
}
