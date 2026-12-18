"use client";

import { useId, useState } from "react";
import { Plus, X } from "lucide-react";
import { CustomerPicker } from "@/components/app/customers/customer-picker";
import { useOpenForm } from "@/components/app/open-form";
import { useStore } from "@/components/app/store";
import { PayQr } from "@/components/pay-qr";
import { Button } from "@/components/ui/button";
import { ChoicePill, Field } from "@/components/ui/field";
import { appText } from "@/data/content";
import { PAY_WAYS, type Checkout, type Settled } from "@/lib/inventory/checkout";
import { customerBalance } from "@/lib/inventory/customers";
import { formatPaise, paiseToInput } from "@/lib/money";
import { payAccounts } from "@/lib/payments";

const { billing, sale: text, errors, settings } = appText;
const { checkout: words } = billing;

const money = { inputMode: "decimal", autoComplete: "off", className: "tabular-nums" } as const;

/** The lower half of a bill: discount, total, and how it is paid. `tried` shows problems only after the first try to finish. */
export function CheckoutPart({ goods, checkout, settled, tried, onChange }: { goods: number; checkout: Checkout; settled: Settled; tried: boolean; onChange: (part: Partial<Checkout>) => void }) {
  const { state, shopId } = useStore();
  const openForm = useOpenForm();
  const id = useId();
  const [discounting, setDiscounting] = useState(checkout.discount !== "");
  const [picking, setPicking] = useState(false);
  const accounts = payAccounts(state.pay, shopId);
  const customer = state.customers.find((item) => item.id === checkout.customerId);
  const { problem, total, paid, credit, discount } = settled;
  // A number that is too big is wrong at once. An empty customer is wrong only after trying to finish.
  const wrong = (field: "discount" | "cash" | "now") => (problem?.field === field ? errors[problem.error] : undefined);

  return (
    <>
      <div className="mt-4 border-t border-border pt-3">
        {discounting ? (
          <div className="pb-4">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Field id={`${id}-discount`} label={words.discount} value={checkout.discount} autoFocus onChange={(event) => onChange({ discount: event.target.value })} aria-required={false} {...money} />
              </div>
              <div role="radiogroup" aria-label={words.discountIn} className="flex gap-1.5">
                {([false, true] as const).map((percent) => (
                  <ChoicePill key={String(percent)} type="radio" name={`${id}-unit`} checked={checkout.percent === percent} onChange={() => onChange({ percent })} className="h-13 min-w-12 justify-center px-3 text-lg">
                    {percent ? words.percent : words.rupees}
                  </ChoicePill>
                ))}
              </div>
              <button
                type="button"
                aria-label={words.removeDiscount}
                onClick={() => {
                  setDiscounting(false);
                  onChange({ discount: "" });
                }}
                className="-mr-2 inline-flex h-13 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07]"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <p role="status" className="mt-1.5 text-sm font-medium text-red-700 dark:text-red-300">
              {wrong("discount")}
            </p>
            {discount > 0 && (
              <dl className="mt-2 grid grid-cols-2 gap-y-1 tabular-nums">
                <dt>{words.goods}</dt>
                <dd className="text-right">{formatPaise(goods)}</dd>
                <dt>{words.discount}</dt>
                <dd className="text-right">{formatPaise(-discount)}</dd>
              </dl>
            )}
          </div>
        ) : (
          goods > 0 && (
            <button type="button" onClick={() => setDiscounting(true)} className="flex min-h-11 cursor-pointer items-center gap-2 font-medium text-brand underline-offset-4 hover:underline">
              <Plus className="size-4" aria-hidden="true" />
              {words.addDiscount}
            </button>
          )
        )}
      </div>
      <p className="flex items-baseline justify-between border-t-2 border-foreground pt-4">
        <span className="font-medium">{text.total}</span>
        <span aria-live="polite" className="font-display text-5xl leading-none tabular-nums">
          {formatPaise(total)}
        </span>
      </p>
      <p className="mt-2 text-right text-sm text-muted-foreground">{text.includes}</p>
      <fieldset className="mt-5 min-w-0">
        <legend className="font-medium">{text.payment}</legend>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {PAY_WAYS.map((way) => (
            <ChoicePill key={way} type="radio" name={`${id}-way`} checked={checkout.way === way} onChange={() => onChange({ way })} className="justify-center px-2 text-center text-[0.9375rem]">
              {words.ways[way]}
            </ChoicePill>
          ))}
        </div>
        {checkout.way === "both" && (
          <div className="mt-4">
            <Field id={`${id}-cash`} prefix="₹" label={words.cashPart} value={checkout.cash} onChange={(event) => onChange({ cash: event.target.value })} error={wrong("cash")} {...money} />
            <p aria-live="polite" className="mt-3 flex justify-between gap-4 tabular-nums">
              <span>{words.upiPart}</span>
              <strong className="font-semibold">{formatPaise(paid.upi)}</strong>
            </p>
          </div>
        )}
        {checkout.way === "later" && (
          <div className="mt-4 grid gap-4">
            <div>
              {customer ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary py-3 pl-4 pr-2 text-secondary-foreground">
                  <p className="min-w-0">
                    <span className="wrap-anywhere block font-semibold">{customer.name}</span>
                    <span className="block text-sm tabular-nums">
                      {words.owesBefore} {formatPaise(Math.max(customerBalance(state, customer.id), 0))}
                    </span>
                  </p>
                  <Button type="button" variant="ghost" onClick={() => setPicking(true)} className="shrink-0 px-4">
                    {words.change}
                  </Button>
                </div>
              ) : (
                <Button type="button" variant="outline" aria-invalid={tried && problem?.field === "customer"} onClick={() => setPicking(true)} className="h-13 w-full border-foreground/45 text-base aria-invalid:border-red-700 dark:aria-invalid:border-red-300">
                  {words.choose}
                </Button>
              )}
              {tried && problem?.field === "customer" && (
                <p role="alert" className="mt-2 text-sm font-medium text-red-700 dark:text-red-300">
                  {errors.whoOwes}
                </p>
              )}
            </div>
            <Field id={`${id}-now`} prefix="₹" label={words.now} hint={words.nowHint} optional value={checkout.now} onChange={(event) => onChange({ now: event.target.value })} error={wrong("now")} {...money} />
            {paid.cash + paid.upi > 0 && (
              <div role="radiogroup" aria-label={words.nowBy} className="flex gap-2">
                {(["cash", "upi"] as const).map((way) => (
                  <ChoicePill key={way} type="radio" name={`${id}-now-by`} checked={checkout.nowBy === way} onChange={() => onChange({ nowBy: way })} className="flex-1 justify-center">
                    {text[way]}
                  </ChoicePill>
                ))}
              </div>
            )}
            <dl aria-live="polite" className="grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
              <dt className="font-semibold">{words.later}</dt>
              <dd className="text-right font-semibold">{formatPaise(credit)}</dd>
              {customer && (
                <>
                  <dt className="text-muted-foreground">{words.owesAfter}</dt>
                  <dd className="text-right">{formatPaise(Math.max(customerBalance(state, customer.id) + credit, 0))}</dd>
                </>
              )}
            </dl>
          </div>
        )}
        {(checkout.way === "upi" || paid.upi > 0) && (
          <div className="mt-4">
            {accounts.length === 0 ? (
              <Button type="button" variant="outline" onClick={() => openForm({ kind: "payAccount" })} className="w-full">
                {settings.upi.add}
              </Button>
            ) : (
              paid.upi > 0 && <PayQr key={paiseToInput(paid.upi)} accounts={accounts} paise={paid.upi} />
            )}
            <p className="mt-2.5 text-center text-sm text-muted-foreground">{text.upiNote}</p>
          </div>
        )}
      </fieldset>
      {picking && (
        <CustomerPicker
          onPick={(customerId) => {
            onChange({ customerId });
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  );
}
