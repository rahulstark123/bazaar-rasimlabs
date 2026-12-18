"use client";

import { useState, type KeyboardEvent } from "react";
import { Delete } from "lucide-react";
import { toolsText } from "@/data/content";
import { calculate } from "@/lib/tools";
import { cn } from "@/lib/utils";

const text = toolsText.calculator;
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const OPS = "+−×÷";
type Key = { show: string; type: string; label?: string; kind?: "op" | "do" | "equals" };
const KEYS: Key[] = [
  { show: "C", type: "clear", label: text.keys.clear, kind: "do" },
  { show: "⌫", type: "back", label: text.keys.back, kind: "do" },
  { show: "%", type: "%", label: text.keys.percent, kind: "op" },
  { show: "÷", type: "÷", label: text.keys.divide, kind: "op" },
  ...["7", "8", "9"].map((show) => ({ show, type: show })),
  { show: "×", type: "×", label: text.keys.times, kind: "op" },
  ...["4", "5", "6"].map((show) => ({ show, type: show })),
  { show: "−", type: "−", label: text.keys.minus, kind: "op" },
  ...["1", "2", "3"].map((show) => ({ show, type: show })),
  { show: "+", type: "+", label: text.keys.plus, kind: "op" },
  { show: "00", type: "00" },
  { show: "0", type: "0" },
  { show: ".", type: ".", label: text.keys.point },
  { show: "=", type: "=", label: text.keys.equals, kind: "equals" },
];
const FROM_KEYBOARD: Record<string, string> = { "*": "×", x: "×", "/": "÷", "-": "−", Enter: "=", "=": "=", Backspace: "back", Delete: "clear", c: "clear" };

/** Adds a key to what is typed, keeping it a sum that can be worked out. */
function press(typed: string, key: string): string {
  if (key === "clear") return "";
  if (key === "back") return typed.slice(0, -1);
  if (key === "=") {
    const answer = calculate(typed);
    return answer === null ? typed : String(answer).replace("-", "−");
  }
  const last = typed.at(-1) ?? "";
  if (OPS.includes(key)) {
    if (!typed) return key === "−" ? "−" : "";
    return OPS.includes(last) ? typed.slice(0, -1) + key : typed + key;
  }
  if (key === "%") return /\d$/.test(typed) ? typed + "%" : typed;
  if (last === "%") return typed;
  if (key === ".") {
    const current = typed.split(/[+−×÷]/).at(-1) ?? "";
    return current.includes(".") ? typed : typed + (current ? "." : "0.");
  }
  return typed.length < 40 ? typed + key : typed;
}

export function Calculator() {
  const [typed, setTyped] = useState("");
  const answer = calculate(typed);
  const tap = (key: string) => setTyped((now) => press(now, key));
  function onKeyDown(event: KeyboardEvent) {
    if (event.target instanceof HTMLButtonElement && (event.key === "Enter" || event.key === " ")) return;
    const key = /^[0-9.%+]$/.test(event.key) ? event.key : FROM_KEYBOARD[event.key];
    if (!key) return;
    event.preventDefault();
    tap(key);
  }
  return (
    <div onKeyDown={onKeyDown} className="mt-4">
      <div className="rounded-2xl bg-muted/60 px-5 py-4 text-right">
        <p aria-label={text.shown} className="min-h-7 break-all text-lg tabular-nums text-muted-foreground">
          {typed || "0"}
        </p>
        <output aria-live="polite" aria-label={text.result} className="mt-1 block font-display text-4xl tabular-nums text-brand">
          {answer === null ? (typed ? <span className="text-base text-muted-foreground">{text.wrong}</span> : "0") : number.format(answer)}
        </output>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {KEYS.map(({ show, type, label, kind }) => (
          <button
            key={type}
            type="button"
            aria-label={label}
            onClick={() => tap(type)}
            className={cn(
              "flex h-14 cursor-pointer items-center justify-center rounded-2xl text-xl font-medium tabular-nums transition-colors active:scale-95 motion-reduce:active:scale-100",
              !kind && "bg-card ring-1 ring-border hover:bg-foreground/[0.05]",
              kind === "op" && "bg-cobalt-50 text-brand hover:bg-cobalt-200 dark:bg-muted dark:text-foreground",
              kind === "do" && "bg-sand-200 text-cobalt-950 hover:bg-sand-300",
              kind === "equals" && "bg-brand text-brand-foreground hover:bg-brand/90",
            )}
          >
            {type === "back" ? <Delete className="size-5" aria-hidden="true" /> : show}
          </button>
        ))}
      </div>
    </div>
  );
}
