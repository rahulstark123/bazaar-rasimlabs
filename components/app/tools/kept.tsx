"use client";

import { useId, useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useStore } from "@/components/app/store";
import { Line, Result, fill, useKept } from "@/components/app/tools/parts";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { toolsText } from "@/data/content";
import { formatPaise, paiseToInput, parseRupees } from "@/lib/money";
import { NOTES, cashTotal, type CashCount } from "@/lib/tools";

const MOST_NOTES = 100;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is CashCount =>
  isRecord(value) && Number.isSafeInteger(value.coins) && isRecord(value.notes) && Object.values(value.notes).every((count) => Number.isSafeInteger(count) && (count as number) >= 0);

export function CashTool() {
  const text = toolsText.cash;
  const { business } = useStore();
  const [count, setCount] = useKept<CashCount>(`bazaar-cash-${business}`, { notes: {}, coins: 0 }, isCount);
  const [coins, setCoins] = useState(count.coins ? paiseToInput(count.coins) : "");
  const pieces = NOTES.reduce((sum, note) => sum + (count.notes[note] ?? 0), 0);
  return (
    <>
      <div className="mt-5 divide-y divide-border">
        {NOTES.map((note) => {
          const have = count.notes[note] ?? 0;
          return (
            <div key={note} className="flex items-center gap-3 py-2">
              <label htmlFor={`cash-${note}`} className="w-28 shrink-0 font-medium tabular-nums">
                {fill(text.note, { note })}
              </label>
              <span aria-hidden="true" className="text-muted-foreground">×</span>
              <input
                id={`cash-${note}`}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={have || ""}
                onChange={(event) => {
                  const typed = event.target.value.replace(/\D/g, "").slice(0, 5);
                  setCount((now) => ({ ...now, notes: { ...now.notes, [note]: Number(typed || 0) } }));
                }}
                className="h-12 w-24 rounded-xl border border-foreground/45 bg-background px-3 text-right text-lg tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <span className="ml-auto tabular-nums text-muted-foreground">{formatPaise(note * 100 * have)}</span>
            </div>
          );
        })}
      </div>
      <Field
        id="cash-coins"
        label={text.coins}
        inputMode="decimal"
        autoComplete="off"
        prefix="₹"
        placeholder="0"
        value={coins}
        onChange={(event) => {
          setCoins(event.target.value);
          setCount((now) => ({ ...now, coins: parseRupees(event.target.value) ?? 0 }));
        }}
      />
      <Result>
        <Line label={text.total} value={formatPaise(cashTotal(count))} big note={pieces ? fill(text.pieces, { n: pieces }) : undefined} />
      </Result>
      <Button
        variant="outline"
        onClick={() => {
          setCount({ notes: {}, coins: 0 });
          setCoins("");
        }}
        className="mt-4 w-full"
      >
        {toolsText.clear}
      </Button>
    </>
  );
}

type Note = { id: string; text: string; done: boolean };
const isNotes = (value: unknown): value is Note[] => Array.isArray(value) && value.every((note) => isRecord(note) && typeof note.id === "string" && typeof note.text === "string" && typeof note.done === "boolean");

export function NotesTool() {
  const text = toolsText.notes;
  const { business } = useStore();
  const [notes, setNotes] = useKept<Note[]>(`bazaar-notes-${business}`, [], isNotes);
  const [typed, setTyped] = useState("");
  const prefix = useId();
  const full = notes.length >= MOST_NOTES;
  function add(event: FormEvent) {
    event.preventDefault();
    const clean = typed.trim().slice(0, 200);
    if (!clean || full) return;
    setNotes((now) => [{ id: `${Date.now()}-${now.length}`, text: clean, done: false }, ...now]);
    setTyped("");
  }
  return (
    <>
      <form onSubmit={add} className="flex items-end gap-2">
        <Field id="note-new" label={text.new} placeholder={text.newHint} value={typed} maxLength={200} autoComplete="off" onChange={(event) => setTyped(event.target.value)} className="min-w-0" error={full ? text.full : undefined} />
        <Button type="submit" className="mb-0.5 h-12 shrink-0 px-5" disabled={full}>
          <Plus aria-hidden="true" />
          {text.add}
        </Button>
      </form>
      {notes.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-muted/60 p-5 text-center text-muted-foreground">{text.empty}</p>
      ) : (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {notes.map((note) => (
            <li key={note.id} className="flex items-center gap-3">
              <label className="flex min-h-13 flex-1 cursor-pointer items-center gap-3 py-2">
                <input
                  type="checkbox"
                  checked={note.done}
                  onChange={() => setNotes((now) => now.map((item) => (item.id === note.id ? { ...item, done: !item.done } : item)))}
                  className="size-5 shrink-0 cursor-pointer accent-brand"
                  aria-describedby={`${prefix}-${note.id}`}
                />
                <span id={`${prefix}-${note.id}`} className={note.done ? "text-muted-foreground line-through" : undefined}>
                  {note.text}
                </span>
              </label>
              <button
                type="button"
                onClick={() => setNotes((now) => now.filter((item) => item.id !== note.id))}
                aria-label={fill(text.remove, { note: note.text })}
                className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {notes.some((note) => note.done) && (
        <Button variant="outline" onClick={() => setNotes((now) => now.filter((note) => !note.done))} className="mt-4 w-full">
          {text.clearDone}
        </Button>
      )}
    </>
  );
}
