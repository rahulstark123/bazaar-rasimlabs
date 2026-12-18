"use client";

import { useState, type FormEvent } from "react";
import { AiMark, useAi } from "@/components/app/ai/ai-parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCancel, FormError, TextAreaField } from "@/components/ui/field";
import { appText } from "@/data/content";
import { readList, type ListGood, type ListResult } from "@/lib/ai/list";
import { MAX_GOODS, MAX_LIST } from "@/lib/ai/tasks";

const { ai } = appText;
const { list: text } = ai;

/** Turns typed or pasted words into bill lines. The owner still checks the bill and finishes the sale. */
export function ListDialog({ goods, onRead, onClose }: { goods: ListGood[]; onRead: (result: ListResult) => void; onClose: () => void }) {
  const { busy, error, setError, run } = useAi();
  const [typed, setTyped] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!typed.trim()) return;
    const known = goods.slice(0, MAX_GOODS);
    const answer = await run({ task: "list", text: typed.trim(), goods: known.map(({ name, unit }) => ({ name: name.slice(0, 140), unit })) });
    if (!answer) return;
    const result = readList(answer, known);
    if (result.lines.length === 0 && result.short.length === 0) return setError(text.nothing);
    onRead(result);
    onClose();
  }
  return (
    <Dialog guard title={text.title} lead={text.lead} onClose={onClose}>
      <form onSubmit={submit} className="mt-5 grid gap-5">
        <TextAreaField id="shopping-list" maxLength={MAX_LIST} label={text.label} placeholder={text.placeholder} hint={ai.check} value={typed} onChange={(event) => setTyped(event.target.value)} />
        <FormError message={error} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy || !typed.trim()} className="h-13 flex-1 text-base">
            <AiMark busy={busy} />
            {busy ? ai.thinking : text.make}
          </Button>
          <DialogCancel />
        </div>
      </form>
    </Dialog>
  );
}
