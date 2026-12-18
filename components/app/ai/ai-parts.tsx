"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { askAi } from "@/lib/ai/client";
import type { AiRequest, Answer } from "@/lib/ai/tasks";
import { catalogue } from "@/lib/online/shop";
import type { Shop } from "@/lib/inventory/model";
import { cn } from "@/lib/utils";

const { ai: text } = appText;

/** One question to the AI at a time, with its waiting state and its problem in words. */
export function useAi() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run<R extends AiRequest>(request: R): Promise<Answer<R["task"]> | null> {
    if (busy) return null;
    setBusy(true);
    setError(null);
    const result = await askAi(request);
    setBusy(false);
    if (result.ok) return result.answer;
    setError(text.errors[result.error]);
    return null;
  }
  return { busy, error, setError, run };
}

/** The same mark on every AI button, so the owner always knows who wrote it. */
export const AiMark = ({ busy = false, className }: { busy?: boolean; className?: string }) => <Sparkles aria-hidden="true" className={cn(busy && "animate-pulse motion-reduce:animate-none", className)} />;

/** Three ready lines for a field of the online shop. The owner taps one, and can still change it. */
export function LineIdeas({ kind, shop, idea, max, onPick }: { kind: "tagline" | "notice"; shop: Shop; /** What is typed so far. */ idea: () => string; max: number; onPick: (line: string) => void }) {
  const { state, free } = useStore();
  const { busy, error, setError, run } = useAi();
  const [options, setOptions] = useState<string[]>([]);
  async function get() {
    const categories = [...new Set(catalogue(state, free, shop).map((product) => product.category))].filter(Boolean).slice(0, 20);
    const answer = await run({ task: "line", kind, shop: shop.name.slice(0, 80), city: shop.city.slice(0, 60), categories, idea: idea().trim().slice(0, 120) });
    if (!answer) return;
    const good = answer.options.map((option) => option.trim()).filter((option) => option && option.length <= max).slice(0, 3);
    setOptions(good);
    if (good.length === 0) setError(text.errors.failed);
  }
  return (
    <div className="-mt-3">
      <Button type="button" variant="ghost" onClick={get} disabled={busy} className="-ml-3 px-3 text-brand">
        <AiMark busy={busy} />
        {busy ? text.thinking : text.line.get}
      </Button>
      <div aria-live="polite">
        {options.length > 0 && (
          <>
            <p className="text-sm text-muted-foreground">{text.line.pick}</p>
            <ul className="mt-2 grid gap-2">
              {options.map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(option);
                      setOptions([]);
                    }}
                    className="min-h-11 w-full cursor-pointer rounded-xl bg-secondary px-4 py-2.5 text-left text-secondary-foreground hover:bg-secondary/80"
                  >
                    {option}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted-foreground">{text.check}</p>
          </>
        )}
      </div>
      <FormError message={error} />
    </div>
  );
}
