"use client";

import { useEffect, useState } from "react";
import { amount } from "@/components/app/parts";
import { useStore } from "@/components/app/store";
import { Badge, ReasonDialog } from "@/components/app/vendors/vendor-parts";
import { PayQr } from "@/components/pay-qr";
import { Button } from "@/components/ui/button";
import { ChoicePill, Dialog, FormError } from "@/components/ui/field";
import { appText } from "@/data/content";
import { findVariant, type Payment, type State } from "@/lib/inventory/model";
import { formatDate, formatTime } from "@/lib/inventory/time";
import { formatPaise } from "@/lib/money";
import { payAccounts } from "@/lib/payments";
import { nextStep, type WebOrder, type WebStatus } from "@/lib/online/orders";

const { webOrders: text } = appText;
const TONE = { new: "alert", accepted: "active", packed: "active", ready: "wait", completed: "quiet", rejected: "quiet", cancelled: "quiet" } as const;

export const orderPath = (id: string) => `/dashboard/orders/${id}`;
export const statusWords = (status: WebStatus, way: WebOrder["way"]) => (status === "ready" ? text.status.ready[way] : text.status[status]);
export const WebOrderBadge = ({ order }: { order: WebOrder }) => <Badge tone={TONE[order.status]}>{statusWords(order.status, order.way)}</Badge>;

/** "2 pieces", with the unit the product is sold in. */
export const lineAmount = (state: State, line: WebOrder["lines"][number]) => amount(line.quantity, findVariant(state.products, line.variantId)?.product.unit ?? "piece");

/** "6 min ago", then "3 h ago", then the date. */
export function Ago({ at }: { at: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const minutes = Math.floor((now - Date.parse(at)) / 60_000);
  const words = minutes < 1 ? text.justNow : minutes < 60 ? `${minutes} ${text.minutes}` : minutes < 720 ? `${Math.floor(minutes / 60)} ${text.hours}` : `${formatDate(at)}, ${formatTime(at)}`;
  return <time dateTime={at}>{words}</time>;
}

/** Asks whether the money came. With `complete`, the order is also finished. */
function MoneyDialog({ order, complete, onClose }: { order: WebOrder; complete: boolean; onClose: () => void }) {
  const { state, keep } = useStore();
  const [payment, setPayment] = useState<Payment>(order.payment);
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    const saved = await keep("takeOrderMoney", { orderId: order.id, payment: order.paid ? null : payment, complete }, complete ? `${order.number} ${text.moved.completed}` : text.moneySaved);
    if (saved.ok) return onClose();
    const missing = order.lines.find((line) => line.variantId === saved.variantId);
    setProblem(missing ? `${missing.name}: ${saved.message}` : saved.message);
  }
  return (
    <Dialog title={complete ? text.completeTitle : text.gotMoneyTitle} onClose={onClose}>
      <p className="mt-3 text-pretty text-muted-foreground">{complete ? text.completeText : text.gotMoneyText}</p>
      {!order.paid && (
        <>
          <p className="mt-6 flex items-baseline justify-between gap-4 border-y border-border py-4">
            <span className="font-medium">{text.collect}</span>
            <span className="font-display text-5xl leading-none tabular-nums">{formatPaise(order.total)}</span>
          </p>
          <fieldset className="mt-5">
            <legend className="font-medium">{text.how}</legend>
            <div className="mt-2.5 flex gap-2">
              {(["cash", "upi"] as const).map((value) => (
                <ChoicePill key={value} type="radio" name="order-money" checked={payment === value} onChange={() => setPayment(value)} className="flex-1 justify-center">
                  {text.pays[value]}
                </ChoicePill>
              ))}
            </div>
          </fieldset>
          {payment === "upi" && (
            <div className="mt-5">
              <PayQr accounts={payAccounts(state.pay, order.shopId)} paise={order.total} note={order.number} />
            </div>
          )}
        </>
      )}
      <div className="mt-6 grid gap-4">
        <FormError message={problem} />
        <div className="flex flex-wrap gap-3">
          <Button onClick={save} className="h-13 flex-1 text-base">
            {order.paid ? text.completeNow : complete ? text.yesComplete : text.yes}
          </Button>
          <Button variant="outline" onClick={onClose} className="h-13 flex-1 text-base">
            {text.later}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** The one next step as the main button, the same in the list and on the order. `full` adds the less common ones. */
export function OrderActions({ order, full = false }: { order: WebOrder; full?: boolean }) {
  const { keep, keepOrSay } = useStore();
  const [asking, setAsking] = useState<"complete" | "money" | "rejected" | "cancelled" | null>(null);
  const next = nextStep(order.status);
  if (!next) return null;
  const close = () => setAsking(null);
  const words = text.next[order.status as keyof typeof text.next];
  const moved = (to: keyof typeof text.moved) => `${order.number} ${text.moved[to]}`;
  const isNew = order.status === "new";
  const ends = isNew ? "rejected" : "cancelled";

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() => {
            if (next === "completed") return setAsking("complete");
            if (next === "accepted" || next === "packed" || next === "ready") void keepOrSay("moveWebOrder", { orderId: order.id, to: next, reason: "" }, moved(next));
          }}
          className="h-13 flex-1 px-6 text-base sm:flex-none"
        >
          {typeof words === "string" ? words : words[order.way]}
          <span className="sr-only">: {order.number}</span>
        </Button>
        {full && !isNew && !order.paid && next !== "completed" && (
          <Button variant="outline" onClick={() => setAsking("money")} className="h-13 flex-1 px-6 text-base sm:flex-none">
            {text.gotMoney}
          </Button>
        )}
        {(isNew || full) && (
          <Button variant={isNew ? "outline" : "ghost"} onClick={() => setAsking(ends)} className="h-13 px-6 text-base">
            {isNew ? text.reject : text.cancel}
            <span className="sr-only">: {order.number}</span>
          </Button>
        )}
      </div>
      {(asking === "complete" || asking === "money") && <MoneyDialog order={order} complete={asking === "complete"} onClose={close} />}
      {(asking === "rejected" || asking === "cancelled") && (
        <ReasonDialog
          title={asking === "rejected" ? text.rejectTitle : text.cancelTitle}
          lead={asking === "rejected" ? text.rejectText : [text.cancelText, order.paid && text.cancelPaid].filter(Boolean).join(" ")}
          action={asking === "rejected" ? text.reject : text.cancel}
          reasons={asking === "rejected" ? text.rejectReasons : text.cancelReasons}
          onConfirm={(reason) => keep("moveWebOrder", { orderId: order.id, to: asking, reason }, moved(asking))}
          onClose={close}
        />
      )}
    </>
  );
}
