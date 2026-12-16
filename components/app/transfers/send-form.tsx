"use client";

import { useState } from "react";
import { ArrowUpDown, Minus, Plus, Search } from "lucide-react";
import { matches } from "@/components/app/product-list";
import { LowBadge, ProductPicture, amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { suggestedQuantity } from "@/components/app/vendors/purchase-lines";
import { Button } from "@/components/ui/button";
import { Dialog, Field, FieldError, FormError, SelectField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { lowStock, stockIn, variantName } from "@/lib/inventory/model";
import { ONE, allowsDecimals, formatQuantity, parseQuantity } from "@/lib/inventory/quantity";
import { sendTransfer } from "@/lib/inventory/transfers";

const { transfers: text } = appText;
const plain = (quantity: number) => formatQuantity(quantity).replace(/,/g, "");
const roundButton = "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07] disabled:cursor-default disabled:opacity-40";

export type SendStart = { fromId?: string; toId?: string; variantId?: string; search?: string };

/** The goods of the first shop in one list. What the second shop is running out of comes first. */
export function SendForm({ fromId, toId, variantId, search: startSearch = "", onClose, onSaved }: SendStart & { onClose: () => void; onSaved: (id: string) => void }) {
  const store = useStore();
  const { state, free, index } = store;
  const [from, setFrom] = useState(() => fromId ?? state.shops.find((shop) => shop.id !== toId && shop.id === store.shopId)?.id ?? state.shops.find((shop) => shop.id !== toId)!.id);
  const [to, setTo] = useState(() => toId ?? state.shops.find((shop) => shop.id !== from)!.id);
  const [search, setSearch] = useState(startSearch);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<{ message: string; variantId?: string } | null>(null);

  const left = (id: string, shopId = from) => stockIn(free, state.shops, id, shopId);
  const lowThere = (shopId: string) => new Set(lowStock(state, index, shopId).map((row) => row.variant.id));
  const low = lowThere(to);
  /** Enough to fill the shelf when it is running out, otherwise one. The first shop keeps enough for itself if it can. */
  function firstQuantity(id: string) {
    const product = state.products.find((item) => item.variants.some((variant) => variant.id === id))!;
    const wanted = low.has(id) ? Number(suggestedQuantity(left(id, to), product.lowAt)) * ONE : ONE;
    const spare = left(id) - product.lowAt;
    return plain(Math.min(wanted, spare >= ONE ? spare - (spare % ONE) : left(id), left(id)));
  }
  // Quantities stay as typed until the goods are sent, so "2." can become "2.5".
  const [typed, setTyped] = useState<Record<string, string>>(() => (variantId && left(variantId) > 0 ? { [variantId]: firstQuantity(variantId) } : {}));
  const chosen = Object.keys(typed);

  // The product the owner came from is first, then what is running out there.
  const rank = (id: string) => (id === variantId ? 2 : low.has(id) ? 1 : 0);
  const goods = state.products
    .flatMap((product) => product.variants.map((variant) => ({ id: variant.id, product, name: variantName(product, variant) })))
    .filter(({ id, product }) => id in typed || (left(id) > 0 && matches(product, search)))
    .sort((a, b) => rank(b.id) - rank(a.id));

  const set = (id: string, value: string) => {
    setProblem(null);
    setTyped((now) => ({ ...now, [id]: value }));
  };
  const remove = (id: string) => {
    setProblem(null);
    setTyped((now) => Object.fromEntries(Object.entries(now).filter(([key]) => key !== id)));
  };
  function step(id: string, by: number) {
    const next = Math.min((parseQuantity(typed[id]) ?? 0) + by, left(id));
    if (next <= 0) remove(id);
    else set(id, plain(next));
  }
  function choose(nextFrom: string, nextTo: string) {
    setProblem(null);
    setFrom(nextFrom);
    setTo(nextTo);
    if (nextFrom === from) return;
    // The other shop may have less of these goods, or none.
    setTyped((now) => Object.fromEntries(Object.entries(now).filter(([id]) => left(id, nextFrom) > 0).map(([id, value]) => [id, (parseQuantity(value) ?? 0) > left(id, nextFrom) ? plain(left(id, nextFrom)) : value])));
  }
  const other = (shopId: string) => state.shops.find((shop) => shop.id !== shopId)!.id;

  function save() {
    const outcome = sendTransfer(state, { fromId: from, toId: to, note: note.trim(), lines: chosen.map((id) => ({ variantId: id, quantity: parseQuantity(typed[id]) ?? 0 })) }, store.actor());
    const message = store.keep(outcome, outcome.ok ? `${outcome.state.transfers[0].number} ${text.saved}` : "");
    if (!outcome.ok) {
      setProblem({ message: message!, variantId: outcome.variantId });
      if (outcome.variantId) document.getElementById(`send-${outcome.variantId}`)?.focus();
      return;
    }
    onClose();
    onSaved(outcome.id);
  }

  return (
    <Dialog size="medium" guard changed={chosen.length > 0} title={text.sendTitle} lead={text.sendLead} onClose={onClose}>
      <form
        noValidate
        className="mt-6 grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-end">
          <SelectField id="send-from" label={text.from} value={from} onChange={({ target }) => choose(target.value, target.value === to ? other(target.value) : to)}>
            {state.shops.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.name}
              </option>
            ))}
          </SelectField>
          <button type="button" aria-label={text.swap} onClick={() => choose(to, from)} className="-my-1 inline-flex size-11 cursor-pointer items-center justify-center justify-self-center rounded-full border border-foreground/45 bg-card text-brand hover:bg-foreground/[0.05] sm:my-0.5">
            <ArrowUpDown className="size-5 sm:rotate-90" aria-hidden="true" />
          </button>
          <SelectField id="send-to" label={text.to} value={to} onChange={({ target }) => choose(target.value === from ? other(target.value) : from, target.value)}>
            {state.shops.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.name}
              </option>
            ))}
          </SelectField>
        </div>

        <div>
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              autoComplete="off"
              aria-label={text.find}
              placeholder={text.find}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
              className="h-13 w-full rounded-full border border-foreground/45 bg-card pl-12 pr-5 text-base placeholder:text-muted-foreground"
            />
          </div>
          {goods.length === 0 && <p className="mt-5 text-muted-foreground">{search ? `${appText.products.none}.` : text.nothing}</p>}
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {goods.map(({ id, product, name }) => {
              const value = typed[id];
              const picked = value !== undefined;
              const wrong = problem?.variantId === id;
              return (
                <li key={id} className="py-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <ProductPicture product={product} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-snug">{name}</p>
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular-nums text-muted-foreground">
                        {amount(left(id), product.unit)} {text.here}, {formatQuantity(left(id, to))} {text.there}
                        {low.has(id) && <LowBadge />}
                      </p>
                    </div>
                    {picked ? (
                      <div className="ml-auto flex items-center">
                        <button type="button" aria-label={`${text.less}: ${name}`} onClick={() => step(id, -ONE)} className={roundButton}>
                          <Minus className="size-4" aria-hidden="true" />
                        </button>
                        <input
                          id={`send-${id}`}
                          inputMode={allowsDecimals(product.unit) ? "decimal" : "numeric"}
                          autoComplete="off"
                          aria-label={`${text.quantityOf} ${name}`}
                          aria-invalid={wrong}
                          aria-describedby={wrong ? `send-${id}-error` : undefined}
                          value={value}
                          onChange={(event) => set(id, event.target.value)}
                          className="h-11 w-17 rounded-lg border border-foreground/45 bg-background text-center font-semibold tabular-nums aria-invalid:border-red-700 dark:aria-invalid:border-red-300"
                        />
                        <button type="button" aria-label={`${text.more}: ${name}`} disabled={(parseQuantity(value) ?? 0) >= left(id)} onClick={() => step(id, ONE)} className={roundButton}>
                          <Plus className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <Button type="button" variant="outline" onClick={() => set(id, firstQuantity(id))}>
                        {text.addOne}
                        <span className="sr-only"> {name}</span>
                      </Button>
                    )}
                  </div>
                  <FieldError id={`send-${id}-error`} message={wrong ? problem.message : undefined} />
                </li>
              );
            })}
          </ul>
        </div>

        <Field id="send-note" autoComplete="off" maxLength={120} label={text.note} hint={text.noteHint} optional value={note} onChange={(event) => setNote(event.target.value)} />
        <FormError message={problem && !problem.variantId ? problem.message : null} />
        <div className="sticky -bottom-5 -mx-5 -mb-5 flex items-center justify-between gap-4 border-t border-border bg-background px-5 py-4 sm:-bottom-8 sm:-mx-8 sm:-mb-8 sm:px-8">
          <p aria-live="polite" className="tabular-nums">
            <strong className="text-xl font-semibold">{chosen.length}</strong> {chosen.length === 1 ? text.chosen.one : text.chosen.many}
          </p>
          <Button type="submit" disabled={chosen.length === 0} className="h-13 px-7 text-base">
            {text.save}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
