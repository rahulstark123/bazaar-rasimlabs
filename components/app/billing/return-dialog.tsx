"use client";

import { useState, type FormEvent } from "react";
import { amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, DialogCancel, Field, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { findVariant, type Payment, type Sale } from "@/lib/inventory/model";
import { formatQuantity, parseQuantity } from "@/lib/inventory/quantity";
import { leftOn, planReturn } from "@/lib/inventory/sales";
import { formatPaise } from "@/lib/money";

const { errors, billing } = appText;
const { goBack: text } = billing;

/** Takes goods back, or the whole bill. The money to give back is shown before anything is saved. */
export function ReturnDialog({ sale, cancel, onClose }: { sale: Sale; cancel: boolean; onClose: () => void }) {
  const { state, keep } = useStore();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [restock, setRestock] = useState(true);
  // Money usually goes back the way it came.
  const [mode, setMode] = useState<Payment>(sale.paid.upi > sale.paid.cash ? "upi" : "cash");
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const left = leftOn(state, sale).filter((row) => row.quantity > 0);
  const read = (variantId: string) => parseQuantity(typed[variantId] || "0");
  const lines = left.flatMap(({ line: { variantId } }) => {
    const quantity = read(variantId);
    return quantity ? [{ variantId, quantity }] : [];
  });
  const wrong = left.find(({ line, quantity }) => {
    const value = read(line.variantId);
    return value === null || value > quantity;
  });
  const plan = planReturn(state, sale, { cancel, lines });

  function type(variantId: string, value: string) {
    setProblem(null);
    setTyped((current) => ({ ...current, [variantId]: value }));
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!cancel && wrong) return setProblem(`${wrong.line.name}: ${read(wrong.line.variantId) === null ? errors.quantity : errors.moreThanSold}`);
    const saved = await keep("returnSale", { saleId: sale.id, lines, cancel, restock, mode, reason: reason.trim() }, cancel ? text.savedCancel : text.savedReturn);
    if (saved.ok) onClose();
    else setProblem(saved.message);
  }

  return (
    <Dialog guard title={cancel ? text.cancelTitle : text.returnTitle} lead={cancel ? text.cancelLead : text.returnLead} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-5 grid gap-6">
        {!cancel && (
          <ul className="divide-y divide-border border-y border-border">
            {left.map(({ line, quantity }) => (
              <li key={line.variantId} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="wrap-anywhere block font-medium">{line.name}</span>
                  <span className="block text-sm tabular-nums text-muted-foreground">
                    {amount(quantity, findVariant(state.products, line.variantId)?.product.unit ?? "piece")} {text.left}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <input
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    aria-label={`${text.quantityOf} ${line.name}`}
                    aria-invalid={wrong?.line === line}
                    value={typed[line.variantId] ?? ""}
                    onChange={(event) => type(line.variantId, event.target.value)}
                    className="h-11 w-18 rounded-lg border border-foreground/45 bg-card text-center font-semibold tabular-nums placeholder:text-muted-foreground aria-invalid:border-red-700 dark:aria-invalid:border-red-300"
                  />
                  <Button type="button" variant="secondary" aria-label={`${text.all}: ${line.name}`} onClick={() => type(line.variantId, formatQuantity(quantity).replace(/,/g, ""))} className="px-4">
                    {text.all}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <fieldset>
          <legend className="font-medium">{text.restock}</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {([true, false] as const).map((value) => (
              <ChoicePill key={String(value)} type="radio" name="restock" checked={restock === value} onChange={() => setRestock(value)}>
                {value ? text.yes : text.no}
              </ChoicePill>
            ))}
          </div>
          {!restock && <p className="mt-2 text-sm text-muted-foreground">{text.damagedHint}</p>}
        </fieldset>
        <div>
          <Field id="return-reason" autoComplete="off" maxLength={100} label={text.reason} optional value={reason} onChange={(event) => setReason(event.target.value)} />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {text.reasons[cancel ? "cancel" : "return"].map((item) => (
              <Button key={item} type="button" variant={reason === item ? "default" : "secondary"} onClick={() => {
                  setReason(item);
                  if (item === text.damaged) setRestock(false);
                }}
              >
                {item}
              </Button>
            ))}
          </div>
        </div>
        {plan.refund > 0 && (
          <fieldset>
            <legend className="font-medium">{text.mode}</legend>
            <div className="mt-2.5 flex gap-2">
              {(["cash", "upi"] as const).map((value) => (
                <ChoicePill key={value} type="radio" name="refund-mode" checked={mode === value} onChange={() => setMode(value)} className="flex-1 justify-center">
                  {billing.bills.parts[value]}
                </ChoicePill>
              ))}
            </div>
          </fieldset>
        )}
        {plan.total > 0 && (
          <dl aria-live="polite" className="grid grid-cols-[1fr_auto] items-baseline gap-x-5 gap-y-1.5 border-t-2 border-foreground pt-4 tabular-nums">
            {plan.credit > 0 && (
              <>
                <dt>{text.credit}</dt>
                <dd className="text-right font-semibold">{formatPaise(plan.credit)}</dd>
              </>
            )}
            <dt className="font-medium">{text.refund}</dt>
            <dd className="text-right font-display text-4xl leading-tight">{formatPaise(plan.refund)}</dd>
          </dl>
        )}
        <FormError message={problem} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={!cancel && lines.length === 0 && !wrong} className={cancel ? "h-13 flex-1 bg-red-700 text-base text-white hover:bg-red-800" : "h-13 flex-1 text-base"}>
            {cancel ? text.saveCancel : text.saveReturn}
          </Button>
          <DialogCancel>{cancel ? text.keep : undefined}</DialogCancel>
        </div>
      </form>
    </Dialog>
  );
}
