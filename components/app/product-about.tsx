"use client";

import { Plus, X } from "lucide-react";
import { useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { ChoicePill, Field, FieldError, SelectField, TextAreaField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { FOODS, MAX_FACTS, TAGS } from "@/lib/inventory/model";
import type { productSchema } from "@/lib/inventory/schema";

const { form: text } = appText;

/** Everything customers read about a product. Part of the product form. */
export function ProductAbout({ form }: { form: UseFormReturn<z.input<typeof productSchema>, unknown, z.output<typeof productSchema>> }) {
  const { control, register, formState } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "about.facts" });
  const facts = useWatch({ control, name: "about.facts" });
  const problems = formState.errors.about;
  const used = new Set(facts.map((fact) => fact.label));
  const left = text.suggestions.filter((label) => !used.has(label));
  const chip = "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-foreground/45 bg-card px-4 text-sm font-medium hover:bg-foreground/[0.04]";

  return (
    <div className="grid gap-6">
      <TextAreaField id="description" maxLength={1000} label={text.description} hint={text.descriptionHint} optional error={problems?.description?.message} {...register("about.description")} />
      <fieldset className="min-w-0">
        <legend className="font-medium">{text.facts}</legend>
        {fields.length > 0 && (
          <ul className="mt-2 grid gap-3">
            {fields.map((field, index) => {
              const label = facts[index]?.label;
              const wrong = problems?.facts?.[index]?.label?.message;
              const input = "h-13 w-full min-w-0 rounded-xl border border-foreground/45 bg-card px-3.5 text-base placeholder:text-muted-foreground aria-invalid:border-red-700";
              return (
                <li key={field.id}>
                  <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.75rem] items-center gap-2">
                    <input aria-label={`${text.factName} ${index + 1}`} aria-invalid={Boolean(wrong)} aria-describedby={wrong && `fact-${index}-error`} placeholder={text.factName} maxLength={40} autoComplete="off" className={input} {...register(`about.facts.${index}.label`)} />
                    <input aria-label={label || `${text.factValue} ${index + 1}`} placeholder={text.factValue} maxLength={120} autoComplete="off" className={input} {...register(`about.facts.${index}.value`)} />
                    <button type="button" aria-label={`${text.removeFact} ${label || index + 1}`} onClick={() => remove(index)} className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-foreground/[0.07]">
                      <X className="size-5" aria-hidden="true" />
                    </button>
                  </div>
                  <FieldError id={`fact-${index}-error`} message={wrong} />
                </li>
              );
            })}
          </ul>
        )}
        {fields.length < MAX_FACTS && (
          <>
            <p className="mt-3 text-sm text-muted-foreground">{text.factsHint}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {left.map((label) => (
                <button key={label} type="button" onClick={() => append({ label, value: "" }, { focusName: `about.facts.${fields.length}.value` })} className={chip}>
                  <Plus className="size-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
              <button type="button" onClick={() => append({ label: "", value: "" }, { focusName: `about.facts.${fields.length}.label` })} className={chip}>
                <Plus className="size-4" aria-hidden="true" />
                {text.factOwn}
              </button>
            </div>
          </>
        )}
      </fieldset>
      <fieldset>
        <legend className="font-medium">{text.food}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {FOODS.map((food) => (
            <ChoicePill key={food} type="radio" value={food} {...register("about.food")}>
              {text.foods[food]}
            </ChoicePill>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <SelectField id="tag" label={text.tag} {...register("about.tag")}>
          {TAGS.map((tag) => (
            <option key={tag} value={tag}>
              {text.tags[tag]}
            </option>
          ))}
        </SelectField>
        <Field id="search-words" autoComplete="off" maxLength={120} label={text.searchWords} hint={text.searchWordsHint} optional {...register("about.searchWords")} />
      </div>
    </div>
  );
}
