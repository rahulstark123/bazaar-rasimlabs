"use client";

import { useState } from "react";
import { useStore } from "@/components/app/store";
import { appText, content } from "@/data/content";
import type { Start } from "@/lib/server/plan-payments";
import type { PlanId } from "@/lib/plans";
import { SITE } from "@/lib/site";

const { plan: text, saving } = appText;
const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
const BRAND = "#1e3fc2";

type Answer = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type Razorpay = new (options: object) => { open: () => void };

/** Razorpay's own window is loaded only when someone wants to pay. */
function loadRazorpay(): Promise<Razorpay> {
  const ready = () => (window as unknown as { Razorpay?: Razorpay }).Razorpay;
  return new Promise((resolve, reject) => {
    const there = ready();
    if (there) return resolve(there);
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => {
      const loaded = ready();
      if (loaded) resolve(loaded);
      else reject(new Error("Razorpay is missing"));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error("Razorpay did not load"));
    };
    document.head.append(script);
  });
}

async function post<T>(step: string, body: object): Promise<T> {
  const response = await fetch(`/api/plan/${step}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (response.status === 401) throw new Error(saving.loggedOut);
  if (response.status !== 200 && response.status !== 409) throw new Error(text.failed);
  return (await response.json()) as T;
}

/** Pays for a plan. `note` is what happened, for the plan page. */
export function usePlanPayment() {
  const { state, refresh, say } = useStore();
  const [note, setNote] = useState<string | null>(null);

  async function finish(plan: PlanId, answer: Answer) {
    setNote(text.checking);
    try {
      const { started } = await post<{ started: boolean }>("confirm", { orderId: answer.razorpay_order_id, paymentId: answer.razorpay_payment_id, signature: answer.razorpay_signature });
      if (!started) return setNote(text.late);
      await refresh();
      setNote(null);
      say(`${text.done} ${content.plans.items[plan].name}`);
    } catch {
      setNote(text.late);
    }
  }

  /** Null when Razorpay's window is open, or else what went wrong. `onOpen` closes our own dialog first, because it would lie on top. */
  async function pay(plan: PlanId, stores: number, onOpen: () => void): Promise<string | null> {
    setNote(null);
    try {
      const [Razorpay, start] = await Promise.all([loadRazorpay(), post<Start>("order", { plan, stores })]);
      if (!start.ok) {
        void refresh();
        return start.why === "off" ? text.off : start.why === "fewStores" ? text.fewStores : text.failed;
      }
      const owner = state.members.find((member) => member.role === "owner");
      onOpen();
      new Razorpay({
        key: start.keyId,
        order_id: start.orderId,
        amount: start.amount,
        currency: "INR",
        name: SITE.fullName,
        description: `${content.plans.items[plan].name}, ${stores} ${stores === 1 ? text.store : text.stores}`,
        prefill: { name: owner?.name, contact: owner?.phone },
        theme: { color: BRAND },
        handler: (answer: Answer) => void finish(plan, answer),
      }).open();
      return null;
    } catch (error) {
      const known = error instanceof Error && [saving.loggedOut, text.failed].includes(error.message);
      return known ? (error as Error).message : text.offline;
    }
  }

  return { note, pay };
}

/** Money can come after the owner closed the page. True when a plan started because of it. */
export const lookForPayments = () => post<{ started: boolean }>("check", {}).then(({ started }) => started, () => false);
