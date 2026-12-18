"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AiMark, useAi } from "@/components/app/ai/ai-parts";
import { useStore } from "@/components/app/store";
import { Button } from "@/components/ui/button";
import { Dialog, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { shopFacts } from "@/lib/ai/facts";
import { MAX_QUESTION } from "@/lib/ai/tasks";

const { ai } = appText;
const { ask: text } = ai;
const REMEMBER = 3;

/** Questions about the shop's own numbers. It only reads: the AI cannot change anything. */
export function AskDialog({ onClose }: { onClose: () => void }) {
  const { state, scope } = useStore();
  const { busy, error, run } = useAi();
  const [typed, setTyped] = useState("");
  const [waiting, setWaiting] = useState("");
  const [talks, setTalks] = useState<{ question: string; answer: string }[]>([]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (talks.length || waiting) end.current?.scrollIntoView({ block: "nearest" });
  }, [talks, waiting]);

  async function send(question: string) {
    if (!question || busy) return;
    setWaiting(question);
    setTyped("");
    const reply = await run({ task: "ask", question, facts: shopFacts(state, scope), before: talks.slice(-REMEMBER).map((talk) => ({ ...talk, answer: talk.answer.slice(0, 1200) })) });
    setWaiting("");
    if (reply) setTalks((current) => [...current, { question, answer: reply.answer.trim() }]);
    else setTyped(question);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void send(typed.trim());
  }

  return (
    <Dialog title={text.title} lead={text.lead} onClose={onClose}>
      <div className="mt-5 grid gap-5" aria-live="polite">
        {talks.length === 0 && !waiting && (
          <div>
            <p className="text-sm font-medium">{text.try}</p>
            <ul className="mt-2 grid gap-2">
              {text.examples.map((example) => (
                <li key={example}>
                  <button type="button" onClick={() => send(example)} className="min-h-11 w-full cursor-pointer rounded-xl bg-secondary px-4 py-2.5 text-left text-secondary-foreground hover:bg-secondary/80">
                    {example}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {talks.map((talk, position) => (
          <div key={position} className="border-t border-border pt-4 first:border-0 first:pt-0">
            <p className="wrap-anywhere text-sm text-muted-foreground">
              <span className="sr-only">{text.you}: </span>
              {talk.question}
            </p>
            <p className="wrap-anywhere mt-1.5 whitespace-pre-line text-pretty text-lg leading-relaxed">{talk.answer}</p>
          </div>
        ))}
        {waiting && (
          <div>
            <p className="wrap-anywhere text-sm text-muted-foreground">{waiting}</p>
            <p className="mt-1.5 flex items-center gap-2.5 text-lg">
              <AiMark busy className="size-5 text-brand" />
              {ai.thinking}
            </p>
          </div>
        )}
        <div ref={end} />
      </div>
      <form onSubmit={submit} className="sticky -bottom-5 -mx-5 -mb-5 mt-5 grid gap-3 border-t border-border bg-background px-5 py-4 sm:-bottom-8 sm:-mx-8 sm:-mb-8 sm:px-8">
        <FormError message={error} />
        <div className="flex gap-2">
          <input
            aria-label={text.label}
            placeholder={text.placeholder}
            autoComplete="off"
            enterKeyHint="send"
            maxLength={MAX_QUESTION}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="h-13 min-w-0 flex-1 rounded-full border border-foreground/45 bg-card px-5 text-base placeholder:text-muted-foreground"
          />
          <Button type="submit" disabled={busy || !typed.trim()} className="h-13 px-6 text-base">
            {text.send}
          </Button>
        </div>
        <p className="text-pretty text-xs text-muted-foreground">
          {ai.check} {text.privacy}
        </p>
      </form>
    </Dialog>
  );
}
