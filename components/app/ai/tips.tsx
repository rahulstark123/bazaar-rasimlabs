"use client";

import Link from "next/link";
import { useState } from "react";
import { AiMark, useAi } from "@/components/app/ai/ai-parts";
import { sectionTitle } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { jobFacts } from "@/lib/ai/facts";
import type { Answer } from "@/lib/ai/tasks";

const { ai } = appText;
const { tips: text } = ai;

/** Three things worth doing next. Asked for with a button only, because each answer uses the free limit. */
export function Tips() {
  const { state, scope } = useStore();
  const { busy, error, run } = useAi();
  const [tips, setTips] = useState<Answer<"tips">["tips"]>([]);
  const [fine, setFine] = useState(false);
  async function get() {
    const facts = jobFacts(state, scope);
    if (!facts) return setFine(true);
    const answer = await run({ task: "tips", facts });
    if (answer) setTips(answer.tips.slice(0, 3));
  }
  return (
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div>
          <h2 className={sectionTitle}>{text.title}</h2>
          <p className="mt-1 text-pretty text-muted-foreground">{text.lead}</p>
        </div>
        <Button variant={tips.length ? "outline" : "default"} onClick={get} disabled={busy} className="h-13 px-6 text-base">
          <AiMark busy={busy} />
          {busy ? ai.thinking : tips.length ? text.again : text.get}
        </Button>
      </div>
      <div aria-live="polite">
        {fine && <p className="mt-5 font-medium">{text.fine}</p>}
        {tips.length > 0 && (
          <>
            <ol className="mt-6 grid gap-x-10 gap-y-6 border-t border-border pt-6 lg:grid-cols-3">
              {tips.map((tip) => (
                <li key={tip.title}>
                  <p className="text-balance text-lg font-semibold leading-snug">{tip.title}</p>
                  <p className="mt-1.5 text-pretty">{tip.text}</p>
                  <Link href={`/dashboard/${tip.place}`} className="inline-flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
                    {text.places[tip.place]}
                  </Link>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-muted-foreground">{ai.check}</p>
          </>
        )}
      </div>
      {error && (
        <div className="mt-5">
          <FormError message={error} />
        </div>
      )}
    </section>
  );
}
