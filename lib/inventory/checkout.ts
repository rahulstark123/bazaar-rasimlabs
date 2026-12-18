import type { ErrorCode, Paid, Payment } from "@/lib/inventory/model";
import { parseRupees } from "@/lib/money";

/** How a bill is settled, as typed on the New sale screen. */
export const PAY_WAYS = ["cash", "upi", "both", "later"] as const;
export type PayWay = (typeof PAY_WAYS)[number];
export type Checkout = {
  discount: string;
  percent: boolean;
  way: PayWay;
  /** The cash part when it is paid in two ways. The rest is UPI. */
  cash: string;
  /** What is paid at once when the rest is for later, and how. */
  now: string;
  nowBy: Payment;
  customerId: string | null;
};
export const newCheckout: Checkout = { discount: "", percent: false, way: "cash", cash: "", now: "", nowBy: "cash", customerId: null };

export type Problem = { field: "discount" | "cash" | "now" | "customer"; error: ErrorCode };
export type Settled = { discount: number; total: number; paid: Paid; credit: number; customerId: string | null; problem: Problem | null };

/** Reads what was typed into exact paise. With a problem the other numbers are still shown as far as they make sense. */
export function settle(goods: number, checkout: Checkout): Settled {
  const read = (typed: string) => (typed.trim() ? parseRupees(typed) : 0);
  let problem: Problem | null = null;
  const typed = read(checkout.discount);
  let discount = typed === null ? null : checkout.percent ? (typed <= 10_000 ? Math.round((goods * typed) / 10_000) : null) : typed;
  if (discount === null || discount > goods) {
    discount = 0;
    problem = { field: "discount", error: "badDiscount" };
  }
  const total = goods - discount;
  const paid: Paid = { cash: 0, upi: 0 };
  const take = (field: "cash" | "now", value: string) => {
    const money = read(value);
    if (money !== null && money <= total) return money;
    problem ??= { field, error: "paidTooMuch" };
    return 0;
  };
  switch (checkout.way) {
    case "both":
      paid.cash = take("cash", checkout.cash);
      paid.upi = total - paid.cash;
      break;
    case "later":
      paid[checkout.nowBy] = take("now", checkout.now);
      break;
    default:
      paid[checkout.way] = total;
  }
  const credit = total - paid.cash - paid.upi;
  const customerId = checkout.way === "later" ? checkout.customerId : null;
  if (credit > 0 && !customerId) problem ??= { field: "customer", error: "whoOwes" };
  return { discount, total, paid, credit, customerId, problem };
}
