"use client";

import { useRef, useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { AiMark, useAi } from "@/components/app/ai/ai-parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import type { productSchema } from "@/lib/inventory/schema";

const { ai } = appText;
const { product: text } = ai;
const LIMITS = { "about.description": 1000, category: 40, "about.searchWords": 120 } as const;
type Part = keyof typeof LIMITS;

/** Fills the online details from the product's name. It never writes over the owner's own words, only over its own. */
export function WriteProduct({ form, onWritten }: { form: UseFormReturn<z.input<typeof productSchema>, unknown, z.output<typeof productSchema>>; onWritten: () => void }) {
  const { state } = useStore();
  const { busy, error, setError, run } = useAi();
  const [done, setDone] = useState(false);
  const written = useRef<Partial<Record<Part, string>>>({});
  const name = useWatch({ control: form.control, name: "name" }).trim();

  async function write() {
    setDone(false);
    const open = (part: Part) => {
      const now = (form.getValues(part) ?? "").trim();
      return !now || now === written.current[part];
    };
    if (name.length < 2) return setError(text.noName);
    if (!(Object.keys(LIMITS) as Part[]).some(open)) return setError(text.full);
    const { brand, unit } = form.getValues();
    const categories = [...new Set(state.products.map((product) => product.category))].filter(Boolean).slice(0, 40);
    const answer = await run({ task: "product", name: name.slice(0, 100), brand: (brand ?? "").trim().slice(0, 60), unit, categories });
    if (!answer) return;
    const parts: Record<Part, string> = { "about.description": answer.description, category: answer.category, "about.searchWords": answer.searchWords };
    for (const part of Object.keys(LIMITS) as Part[]) {
      // Asked again here, because the owner can type while the AI is thinking.
      const value = parts[part].trim().slice(0, LIMITS[part]);
      if (!value || !open(part)) continue;
      form.setValue(part, value, { shouldDirty: true, shouldValidate: true });
      written.current[part] = value;
    }
    setDone(true);
    onWritten();
  }

  return (
    <div className="grid gap-2">
      <Button type="button" variant="secondary" onClick={write} disabled={busy} className="h-12 justify-self-stretch px-6 text-base sm:justify-self-start">
        <AiMark busy={busy} />
        {busy ? ai.thinking : text.write}
      </Button>
      <p role="status" className="text-sm text-muted-foreground">
        {done ? text.done : text.hint}
      </p>
      <FormError message={error} />
    </div>
  );
}
