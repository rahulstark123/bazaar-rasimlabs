"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { TriangleAlert } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { useStore } from "@/components/app/store";
import { PayQr } from "@/components/pay-qr";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, DialogCancel, Field, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { takeSchema } from "@/lib/inventory/customer-schema";
import { customerBalance, type Customer } from "@/lib/inventory/customers";
import { formatPaise, paiseToInput, parseRupees } from "@/lib/money";
import { payAccounts } from "@/lib/payments";

const { customers, billing, sale } = appText;
const { payForm: text, remove } = customers;

/** Writes down money a customer brought, and shows what is left before saving. */
export function TakePayment({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const { state, shopId, keep } = useStore();
  const [error, setError] = useState<string | null>(null);
  const { register, control, handleSubmit, setValue, formState } = useForm({ resolver: zodResolver(takeSchema), defaultValues: { amount: "", mode: "cash" as "cash" | "upi", note: "" } });
  const [typed, mode] = useWatch({ control, name: ["amount", "mode"] });
  const balance = customerBalance(state, customer.id);
  const paise = parseRupees(typed) ?? 0;
  const left = balance - paise;
  const accounts = payAccounts(state.pay, shopId);
  const submit = handleSubmit(async (values) => {
    const saved = await keep("takePayment", { ...values, customerId: customer.id, shopId }, `${text.saved} ${formatPaise(values.amount)}`);
    if (saved.ok) onClose();
    else setError(saved.message);
  });

  return (
    <Dialog guard title={text.title} lead={customer.name} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-6">
        <div>
          <Field id="take-amount" inputMode="decimal" autoComplete="off" prefix="₹" label={text.amount} error={formState.errors.amount?.message} className="h-15 text-2xl font-semibold tabular-nums" {...register("amount")} />
          {balance > 0 && (
            <Button type="button" variant="secondary" onClick={() => setValue("amount", paiseToInput(balance), { shouldValidate: formState.isSubmitted })} className="mt-2.5 tabular-nums">
              {text.all} {formatPaise(balance)}
            </Button>
          )}
          <p aria-live="polite" className="mt-3 tabular-nums">
            <span className="text-muted-foreground">{left < 0 ? text.afterAhead : text.after}</span> <strong className="font-semibold">{formatPaise(Math.abs(left))}</strong>
          </p>
        </div>
        <fieldset>
          <legend className="font-medium">{text.mode}</legend>
          <div className="mt-2.5 flex gap-2">
            {(["cash", "upi"] as const).map((value) => (
              <ChoicePill key={value} type="radio" value={value} {...register("mode")} className="flex-1 justify-center">
                {billing.bills.parts[value]}
              </ChoicePill>
            ))}
          </div>
          {mode === "upi" && paise > 0 && accounts.length > 0 && (
            <div className="mt-4">
              <PayQr key={paise} accounts={accounts} paise={paise} />
              <p className="mt-2.5 text-center text-sm text-muted-foreground">{sale.upiNote}</p>
            </div>
          )}
        </fieldset>
        <Field id="take-note" autoComplete="off" maxLength={100} label={text.note} optional error={formState.errors.note?.message} {...register("note")} />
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

/** Says what will be gone, and needs a tick before the red button works. */
export function DeleteCustomer({ customer, onDeleted, onClose }: { customer: Customer; onDeleted: () => void; onClose: () => void }) {
  const { state, keep } = useStore();
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const balance = customerBalance(state, customer.id);
  async function confirm() {
    const saved = await keep("deleteCustomer", { customerId: customer.id }, `${customer.name} ${remove.done}`);
    if (saved.ok) onDeleted();
    else setError(saved.message);
  }

  return (
    <Dialog title={`${remove.title} ${customer.name}?`} onClose={onClose}>
      <p className="mt-2 flex gap-3 rounded-2xl bg-red-50 p-4 font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
        <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <span className="text-pretty">{remove.warning}</span>
      </p>
      {balance > 0 && (
        <p className="mt-4 text-pretty font-semibold tabular-nums text-red-700 dark:text-red-300">
          {remove.owes} {formatPaise(balance)}. {remove.owesText}
        </p>
      )}
      <p className="mt-4 text-pretty text-muted-foreground">{remove.stays}</p>
      <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-4 font-medium">
        <input type="checkbox" checked={sure} onChange={(event) => setSure(event.target.checked)} className="size-5 shrink-0 accent-red-700" />
        {remove.sure}
      </label>
      <FormError message={error} />
      <div className="mt-4 flex flex-wrap gap-3">
        <Button disabled={!sure} onClick={confirm} className="h-13 flex-1 bg-red-700 text-base text-white hover:bg-red-800">
          {remove.yes}
        </Button>
        <DialogCancel />
      </div>
    </Dialog>
  );
}
