"use client";

import { useState } from "react";
import { amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, DialogCancel, Field, FieldError, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { findVariant } from "@/lib/inventory/model";
import { allowsDecimals, formatQuantity, parseQuantity } from "@/lib/inventory/quantity";
import { LOSSES, type Loss, type Transfer } from "@/lib/inventory/transfers";

const { transfers: text } = appText;

/** Starts with everything as received, so a full delivery is one tap. */
export function ReceiveForm({ transfer, onClose }: { transfer: Transfer; onClose: () => void }) {
  const { state, keep } = useStore();
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(transfer.lines.map((line) => [line.variantId, formatQuantity(line.quantity).replace(/,/g, "")])));
  const [loss, setLoss] = useState<Loss | null>(null);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<{ message: string; variantId?: string } | null>(null);
  const shopName = (id: string) => state.shops.find((shop) => shop.id === id)?.name ?? "";
  const fromName = shopName(transfer.fromId);
  const short = transfer.lines.some((line) => (parseQuantity(typed[line.variantId]) ?? line.quantity) < line.quantity);

  async function save() {
    const wrong = (message: string, variantId?: string) => {
      setProblem({ message, variantId });
      if (variantId) document.getElementById(`got-${variantId}`)?.focus();
    };
    const counts = transfer.lines.map(({ variantId }) => ({ variantId, count: parseQuantity(typed[variantId]) }));
    const unread = counts.find(({ count }) => count === null);
    if (unread) return wrong(appText.errors.quantity, unread.variantId);
    const received = Object.fromEntries(counts.map(({ variantId, count }) => [variantId, count ?? 0]));
    const saved = await keep("receiveTransfer", { transferId: transfer.id, received, loss, reason: reason.trim() }, `${transfer.number} ${text.receivedNow}`);
    if (saved.ok) onClose();
    else wrong(saved.message, saved.variantId);
  }

  return (
    <Dialog guard title={text.receiveTitle} lead={`${transfer.number}, ${fromName} ${text.arrow} ${shopName(transfer.toId)}. ${text.receiveLead}`} onClose={onClose}>
      <form
        noValidate
        className="mt-5 grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <ul className="divide-y divide-border border-y border-border">
          {transfer.lines.map(({ variantId, name, quantity }) => {
            const unit = findVariant(state.products, variantId)?.product.unit ?? "piece";
            const wrong = problem?.variantId === variantId;
            return (
              <li key={variantId} className="py-3.5">
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor={`got-${variantId}`} className="min-w-0">
                    <span className="block font-medium leading-snug">{name}</span>
                    <span className="block text-sm tabular-nums text-muted-foreground">
                      {text.of} {amount(quantity, unit)}
                    </span>
                  </label>
                  <input
                    id={`got-${variantId}`}
                    inputMode={allowsDecimals(unit) ? "decimal" : "numeric"}
                    autoComplete="off"
                    aria-invalid={wrong}
                    aria-describedby={wrong ? `got-${variantId}-error` : undefined}
                    value={typed[variantId]}
                    onChange={(event) => {
                      setProblem(null);
                      setTyped({ ...typed, [variantId]: event.target.value });
                    }}
                    className="h-13 w-24 shrink-0 rounded-xl border border-foreground/45 bg-card text-center text-lg font-semibold tabular-nums aria-invalid:border-red-700 dark:aria-invalid:border-red-300"
                  />
                </div>
                <FieldError id={`got-${variantId}-error`} message={wrong ? problem.message : undefined} />
              </li>
            );
          })}
        </ul>
        {short && (
          <div className="grid gap-5">
            <fieldset>
              <legend className="font-medium">{text.where}</legend>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {LOSSES.map((value) => (
                  <ChoicePill
                    key={value}
                    type="radio"
                    name="loss"
                    checked={loss === value}
                    onChange={() => {
                      setLoss(value);
                      setProblem(null);
                    }}
                  >
                    {text.losses[value].replace("{shop}", fromName)}
                  </ChoicePill>
                ))}
              </div>
              {loss && <p className="mt-2.5 text-pretty text-sm text-muted-foreground">{text.lossNote[loss].replace("{shop}", fromName)}</p>}
            </fieldset>
            <Field id="loss-reason" autoComplete="off" maxLength={120} label={text.what} optional value={reason} onChange={(event) => setReason(event.target.value)} />
          </div>
        )}
        <FormError message={problem && !problem.variantId ? problem.message : null} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" className="h-13 flex-1 text-base">
            {text.receiveSave}
          </Button>
          <DialogCancel className="flex-1" />
        </div>
      </form>
    </Dialog>
  );
}
