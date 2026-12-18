import { creditOf, lineNet, nextNumber, type Actor, type Entry, type Outcome, type Payment, type Sale, type SoldLine, type State } from "@/lib/inventory/model";
import { customerBalance } from "@/lib/inventory/customers";
import { ONE, allowsDecimals, lineTotal } from "@/lib/inventory/quantity";
import { findVariant } from "@/lib/inventory/model";

/**
 * Goods that come back. A return is kept as a sale with minus signs on the day it happened, so every report adds up by itself.
 * The old bill is never changed, only marked when the whole of it was cancelled.
 */
export const returnsOf = (state: State, saleId: string) => state.sales.filter((sale) => sale.returnOf === saleId);

/** What is left of each line after earlier returns: how much can still come back, and the money for it. */
export function leftOn(state: State, sale: Sale): { line: SoldLine; quantity: number; net: number }[] {
  const back = returnsOf(state, sale.id).flatMap((item) => item.lines);
  return sale.lines.map((line) => {
    const same = back.filter((item) => item.variantId === line.variantId);
    return { line, quantity: line.quantity + same.reduce((sum, item) => sum + item.quantity, 0), net: lineNet(line) + same.reduce((sum, item) => sum + lineNet(item), 0) };
  });
}

export type ReturnInput = {
  saleId: string;
  /** Left out when the whole bill is cancelled. */
  lines: { variantId: string; quantity: number }[];
  cancel: boolean;
  /** False when the goods cannot be sold again. They are then written down as damaged. */
  restock: boolean;
  /** How money is given back, after the customer's credit is settled. */
  mode: Payment;
  reason: string;
};

type Plan = { lines: SoldLine[]; fee: number; total: number; /** Taken off what the customer owes. */ credit: number; /** To give back. */ refund: number };

/** Works out a return without saving it, so the owner sees the money first. */
export function planReturn(state: State, sale: Sale, input: Pick<ReturnInput, "lines" | "cancel">): Plan {
  const left = leftOn(state, sale);
  const wanted = new Map(input.lines.map((line) => [line.variantId, line.quantity]));
  const lines = left.flatMap<SoldLine>(({ line, quantity, net }) => {
    const back = input.cancel ? quantity : Math.min(wanted.get(line.variantId) ?? 0, quantity);
    if (back <= 0) return [];
    // The last part takes what is left, so the parts always add up to the line.
    const money = back === quantity ? net : Number((BigInt(net) * BigInt(back)) / BigInt(quantity));
    const full = lineTotal(line.price, back);
    return [{ ...line, quantity: -back, total: -full, off: money - full }];
  });
  const fee = input.cancel ? sale.fee : 0;
  const total = fee - lines.reduce((sum, line) => sum + lineNet(line), 0);
  const unpaid = creditOf(sale) + returnsOf(state, sale.id).reduce((sum, item) => sum + creditOf(item), 0);
  const credit = sale.customerId ? Math.max(Math.min(total, unpaid, customerBalance(state, sale.customerId)), 0) : 0;
  return { lines, fee, total, credit, refund: total - credit };
}

export function returnSale(state: State, input: ReturnInput, { at, by }: Actor): Outcome {
  const sale = state.sales.find((item) => item.id === input.saleId);
  if (!sale || sale.returnOf) return { ok: false, error: "unknown" };
  if (sale.cancelled) return { ok: false, error: "saleCancelled" };
  for (const { variantId, quantity } of input.cancel ? [] : input.lines) {
    const row = leftOn(state, sale).find(({ line }) => line.variantId === variantId);
    const unit = findVariant(state.products, variantId)?.product.unit;
    if (!row || !Number.isSafeInteger(quantity) || quantity <= 0) return { ok: false, error: "badQuantity", variantId };
    if (unit && !allowsDecimals(unit) && quantity % ONE) return { ok: false, error: "wholeOnly", variantId };
    if (quantity > row.quantity) return { ok: false, error: "moreThanSold", variantId };
  }
  const { lines, fee, total, refund } = planReturn(state, sale, input);
  if (lines.length === 0) return { ok: false, error: "noItems" };
  const id = `s${state.nextId}`;
  const back: Sale = {
    id, number: nextNumber("R", state.sales, 101), at, by, shopId: sale.shopId, orderId: sale.orderId, customerId: sale.customerId, returnOf: sale.id, cancelled: null, reason: input.reason,
    lines, fee: -fee, discount: 0, total: -total, paid: { cash: 0, upi: 0, [input.mode]: refund ? -refund : 0 },
  };
  let nextId = state.nextId + 1;
  const entry = (line: SoldLine, kind: Entry["kind"], change: number): Entry => ({ id: `e${nextId++}`, at, by, shopId: sale.shopId, variantId: line.variantId, kind, change, reason: [sale.number, input.reason].filter(Boolean).join(", ") });
  const entries = lines.flatMap((line) => {
    const returned = entry(line, input.cancel ? "saleCancelled" : "return", -line.quantity);
    return input.restock ? [returned] : [entry(line, "damage", line.quantity), returned];
  });
  return {
    ok: true,
    id,
    state: {
      ...state,
      nextId,
      sales: [back, ...state.sales.map((item) => (item === sale && input.cancel ? { ...item, cancelled: { at, by, reason: input.reason } } : item))],
      entries: [...entries, ...state.entries],
    },
  };
}
