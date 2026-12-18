"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Line, Result, fill } from "@/components/app/tools/parts";
import { Button } from "@/components/ui/button";
import { ChoicePill, Field, SelectField } from "@/components/ui/field";
import { toolsText } from "@/data/content";
import { formatPaise, parseRupees } from "@/lib/money";
import { PACK_UNITS, discount, formatRate, gst, margin, parseRate, perUnit, priceWithMarkup, type PackUnit } from "@/lib/tools";

const money = { inputMode: "decimal", autoComplete: "off", prefix: "₹", placeholder: "0" } as const;
const rateInput = { inputMode: "decimal", autoComplete: "off", placeholder: "0" } as const;
const paiseOf = (typed: string) => (typed.trim() ? parseRupees(typed) : null);

function Pills<T extends string>({ name, label, value, options, onChange }: { name: string; label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <fieldset className="mt-5">
      <legend className="mb-2 font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <ChoicePill key={option.value} type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)}>
            {option.label}
          </ChoicePill>
        ))}
      </div>
    </fieldset>
  );
}

const GST_RATES = ["5", "18", "40", "other"] as const;
export function GstTool() {
  const text = toolsText.gst;
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState<(typeof GST_RATES)[number]>("18");
  const [other, setOther] = useState("");
  const [included, setIncluded] = useState<"add" | "remove">("add");
  const paise = paiseOf(amount);
  const chosen = parseRate(rate === "other" ? other : rate);
  const result = paise !== null && chosen !== null ? gst(paise, chosen, included === "remove") : null;
  return (
    <>
      <Pills name="gst-way" label={text.name} value={included} onChange={setIncluded} options={[{ value: "add", label: text.add }, { value: "remove", label: text.remove }]} />
      <Field id="gst-amount" label={text.amount} value={amount} onChange={(event) => setAmount(event.target.value)} error={amount && paise === null ? toolsText.calculator.wrong : undefined} {...money} />
      <Pills name="gst-rate" label={text.rate} value={rate} onChange={setRate} options={GST_RATES.map((value) => ({ value, label: value === "other" ? text.other : `${value}%` }))} />
      {rate === "other" && <Field id="gst-other" label={text.other} hint={text.otherHint} value={other} onChange={(event) => setOther(event.target.value)} error={other && chosen === null ? text.badRate : undefined} {...rateInput} />}
      {result && chosen !== null && (
        <Result>
          <Line label={text.base} value={formatPaise(result.base)} />
          <Line label={`${text.tax} ${formatRate(chosen)}`} value={formatPaise(result.tax)} note={fill(text.split, { central: formatPaise(result.central), state: formatPaise(result.state) })} />
          <Line label={text.total} value={formatPaise(result.total)} big />
        </Result>
      )}
    </>
  );
}

export function MarginTool() {
  const text = toolsText.margin;
  const [way, setWay] = useState<"know" | "find">("know");
  const [cost, setCost] = useState("");
  const [price, setPrice] = useState("");
  const [add, setAdd] = useState("");
  const costPaise = paiseOf(cost);
  const pricePaise = paiseOf(price);
  const addRate = add.trim() ? parseRate(add) : null;
  const sellAt = costPaise !== null && addRate !== null ? priceWithMarkup(costPaise, addRate) : null;
  const shown = way === "know" ? (costPaise !== null && pricePaise !== null ? margin(costPaise, pricePaise) : null) : sellAt !== null ? margin(costPaise!, sellAt) : null;
  return (
    <>
      <Pills name="margin-way" label={text.name} value={way} onChange={setWay} options={[{ value: "know", label: text.know }, { value: "find", label: text.find }]} />
      <Field id="margin-cost" label={text.cost} value={cost} onChange={(event) => setCost(event.target.value)} {...money} />
      {way === "know" ? (
        <Field id="margin-price" label={text.price} value={price} onChange={(event) => setPrice(event.target.value)} {...money} />
      ) : (
        <Field id="margin-add" label={text.add} hint={text.addHint} value={add} onChange={(event) => setAdd(event.target.value)} {...rateInput} />
      )}
      {shown && (
        <Result>
          {way === "find" && <Line label={text.sell} value={formatPaise(shown.price)} big />}
          <Line label={shown.profit < 0 ? text.loss : text.profit} value={formatPaise(Math.abs(shown.profit))} big={way === "know"} />
          {shown.margin !== null && <Line label={text.margin} value={formatRate(shown.margin)} />}
          {shown.markup !== null && <Line label={text.markup} value={formatRate(shown.markup)} />}
        </Result>
      )}
    </>
  );
}

export function DiscountTool() {
  const text = toolsText.discount;
  const [price, setPrice] = useState("");
  const [by, setBy] = useState<"rate" | "money">("rate");
  const [value, setValue] = useState("");
  const pricePaise = paiseOf(price);
  const rate = by === "rate" && value.trim() ? parseRate(value) : null;
  const off = by === "money" ? paiseOf(value) : null;
  const result = pricePaise === null ? null : rate !== null ? discount(pricePaise, { rate }) : off !== null ? discount(pricePaise, { paise: off }) : null;
  return (
    <>
      <Field id="discount-price" label={text.price} value={price} onChange={(event) => setPrice(event.target.value)} {...money} />
      <Pills name="discount-by" label={text.off} value={by} onChange={(next) => { setBy(next); setValue(""); }} options={[{ value: "rate", label: text.byRate }, { value: "money", label: text.byMoney }]} />
      {by === "rate" ? (
        <Field id="discount-value" label={text.rate} value={value} onChange={(event) => setValue(event.target.value)} {...rateInput} />
      ) : (
        <Field id="discount-value" label={text.money} value={value} onChange={(event) => setValue(event.target.value)} {...money} />
      )}
      {result && (
        <Result>
          <Line label={text.off} value={formatPaise(result.off)} note={result.rate !== null && by === "money" ? fill(text.saves, { rate: formatRate(result.rate) }) : undefined} />
          <Line label={text.pays} value={formatPaise(result.after)} big />
        </Result>
      )}
    </>
  );
}

type Pack = { price: string; size: string; unit: PackUnit };
const emptyPack: Pack = { price: "", size: "", unit: "g" };
const packOf = ({ price, size, unit }: Pack) => {
  const paise = paiseOf(price);
  const amount = Number(size);
  return paise === null || !size.trim() ? null : perUnit(paise, amount, unit);
};

export function PerKgTool() {
  const text = toolsText.perKg;
  const [packs, setPacks] = useState<Pack[]>([emptyPack]);
  const results = packs.map(packOf);
  const change = (index: number, part: Partial<Pack>) => setPacks((now) => now.map((pack, at) => (at === index ? { ...pack, ...part } : pack)));
  const [first, second] = results;
  const both = first && second;
  const comparable = both && first.per === second.per;
  return (
    <>
      {packs.map((pack, index) => {
        const result = results[index];
        return (
          <section key={index} aria-label={fill(text.pack, { n: index + 1 })} className="mt-5 rounded-2xl border border-border p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium">{fill(text.pack, { n: index + 1 })}</h3>
              {index === 1 && (
                <button type="button" onClick={() => setPacks((now) => now.slice(0, 1))} aria-label={text.remove} className="-m-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07]">
                  <X className="size-5" aria-hidden="true" />
                </button>
              )}
            </div>
            <Field id={`pack-${index}-price`} label={text.price} value={pack.price} onChange={(event) => change(index, { price: event.target.value })} {...money} />
            <div className="grid grid-cols-2 gap-3">
              <Field id={`pack-${index}-size`} label={text.size} value={pack.size} onChange={(event) => change(index, { size: event.target.value })} {...rateInput} />
              <SelectField id={`pack-${index}-unit`} label={text.unit} value={pack.unit} onChange={(event) => change(index, { unit: event.target.value as PackUnit })}>
                {PACK_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {text.units[unit]}
                  </option>
                ))}
              </SelectField>
            </div>
            {result && (
              <p aria-live="polite" className="mt-4 tabular-nums">
                <span className="font-display text-2xl text-brand">{fill(text.each, { money: formatPaise(result.each), per: text.per[result.per] })}</span>
                {result.small && result.perSmall !== null && <span className="block text-sm text-muted-foreground">{fill(text.small, { money: formatPaise(result.perSmall), small: result.small })}</span>}
              </p>
            )}
          </section>
        );
      })}
      {packs.length === 1 ? (
        <Button variant="outline" onClick={() => setPacks((now) => [...now, { ...emptyPack, unit: now[0].unit }])} className="mt-4 w-full">
          <Plus aria-hidden="true" />
          {text.other}
        </Button>
      ) : (
        both && (
          <p aria-live="polite" className="mt-4 rounded-2xl bg-muted/60 p-4 font-medium">
            {!comparable
              ? text.apart
              : first.each === second.each
                ? text.same
                : fill(text.cheaper, { n: first.each < second.each ? 1 : 2, money: formatPaise(Math.abs(first.each - second.each)), per: text.per[first.per] })}
          </p>
        )
      )}
    </>
  );
}

