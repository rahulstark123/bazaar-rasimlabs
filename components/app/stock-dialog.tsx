"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, Field, FieldError, FormError, SelectField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { STOCK_KINDS, findVariant, recordStock, variantName, type StockKind } from "@/lib/inventory/model";
import { allowsDecimals, parseQuantity } from "@/lib/inventory/quantity";
import { stockSchema } from "@/lib/inventory/schema";

const { stock: text, kinds, errors } = appText;

/** The only way to change stock by hand. It always asks why, and shows the result before saving. */
export function StockDialog({ variantId = "", shopId, kind = "in", onClose }: { variantId?: string; shopId?: string; kind?: StockKind; onClose: () => void }) {
  const store = useStore();
  const { state } = store;
  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    resolver: zodResolver(stockSchema),
    defaultValues: { variantId, shopId: shopId ?? store.shopId, kind, quantity: "", reason: "" },
  });
  const [chosenId, chosenShop, chosenKind, typed, reason] = useWatch({ control: form.control, name: ["variantId", "shopId", "kind", "quantity", "reason"] });
  const problems = form.formState.errors;

  const found = findVariant(state.products, chosenId);
  const now = found ? store.stock(chosenId, chosenShop) : 0;
  const quantity = parseQuantity(typed);
  const after = quantity === null ? null : chosenKind === "count" ? quantity : chosenKind === "in" || chosenKind === "return" ? now + quantity : now - quantity;

  const submit = form.handleSubmit((values) => {
    setError(null);
    const target = findVariant(state.products, values.variantId);
    if (!target) return setError(errors.unknown);
    if (!allowsDecimals(target.product.unit) && values.quantity % 1000) return form.setError("quantity", { message: errors.wholeOnly }, { shouldFocus: true });
    const problem = store.keep(recordStock(state, values, store.actor()), `${text.saved} ${variantName(target.product, target.variant)}`);
    if (problem) setError(problem);
    else onClose();
  });

  return (
    <Dialog title={text.update} onClose={onClose}>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-6">
        <SelectField id="stock-product" label={text.product} error={problems.variantId?.message} {...form.register("variantId")}>
          <option value="">{text.chooseProduct}</option>
          {state.products.flatMap((product) =>
            product.variants.map((variant) => (
              <option key={variant.id} value={variant.id}>
                {variantName(product, variant)}
              </option>
            )),
          )}
        </SelectField>
        <SelectField id="stock-shop" label={appText.chooseShop} error={problems.shopId?.message} {...form.register("shopId")}>
          {state.shops.map((shop) => (
            <option key={shop.id} value={shop.id}>
              {shop.name}
            </option>
          ))}
        </SelectField>
        <fieldset>
          <legend className="font-medium">{text.what}</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {STOCK_KINDS.map((value) => (
              <ChoicePill key={value} type="radio" value={value} {...form.register("kind", { onChange: () => form.setValue("reason", "") })}>
                {kinds[value]}
              </ChoicePill>
            ))}
          </div>
        </fieldset>
        <div>
          <Field
            id="stock-quantity"
            inputMode="decimal"
            autoComplete="off"
            label={chosenKind === "count" ? text.counted : text.quantity}
            error={problems.quantity?.message}
            className="tabular-nums"
            {...form.register("quantity")}
          />
          {found && (
            <p aria-live="polite" className="mt-3 flex flex-wrap gap-x-6 gap-y-1 tabular-nums">
              <span>
                <span className="text-muted-foreground">{text.now}</span> <strong className="font-semibold">{amount(now, found.product.unit)}</strong>
              </span>
              {after !== null && (
                <span className={after < 0 ? "text-red-700 dark:text-red-300" : undefined}>
                  <span className={after < 0 ? undefined : "text-muted-foreground"}>{text.after}</span> <strong className="font-semibold">{amount(after, found.product.unit)}</strong>
                </span>
              )}
            </p>
          )}
        </div>
        <div>
          <Field id="stock-reason" autoComplete="off" maxLength={120} label={text.reason} {...form.register("reason")} aria-invalid={Boolean(problems.reason)} aria-describedby="stock-reason-problem" />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {text.reasons[chosenKind].map((suggestion) => (
              <Button
                key={suggestion}
                type="button"
                variant={reason === suggestion ? "default" : "secondary"}
                onClick={() => form.setValue("reason", suggestion, { shouldValidate: form.formState.isSubmitted })}
              >
                {suggestion}
              </Button>
            ))}
          </div>
          <FieldError id="stock-reason-problem" message={problems.reason?.message} />
        </div>
        <FormError message={error} />
        <Button type="submit" className="h-13 text-base">
          {text.save}
        </Button>
      </form>
    </Dialog>
  );
}
