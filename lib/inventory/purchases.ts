import { findVariant, indexStock, nextNumber, stockIn, variantName, type Actor, type Entry, type Outcome, type Product, type State } from "@/lib/inventory/model";
import { ONE, lineTotal } from "@/lib/inventory/quantity";
import { addDays, daysUntil } from "@/lib/inventory/time";

/**
 * Buying from vendors. What is owed is never stored: it is the opening balance plus bills, less returns and payments.
 * A saved bill is never edited. A mistake is cancelled with a reason, which also takes its goods back out of stock.
 */
export type Vendor = {
  id: string;
  name: string;
  contact: string;
  phone: string;
  gstin: string;
  address: string;
  city: string;
  productIds: string[];
  /** Days the vendor gives to pay a bill. 0 means pay at once. */
  termDays: number;
  /** Owed to the vendor before Bazaar, in paise. */
  opening: number;
  upi: string;
  account: string;
  ifsc: string;
  note: string;
};
export type OrderLine = { variantId: string; quantity: number; rate: number | null };
export type Order = {
  id: string;
  number: string;
  vendorId: string;
  shopId: string;
  at: string;
  by: string;
  expected: string | null;
  note: string;
  lines: OrderLine[];
  stage: "draft" | "ordered" | "closed" | "cancelled";
  reason: string;
};
export type OrderStatus = Order["stage"] | "partly" | "received";
export const isOpenOrder = (status: OrderStatus) => status === "draft" || status === "ordered" || status === "partly";

export const GST_MODES = ["extra", "included", "none"] as const;
export type GstMode = (typeof GST_MODES)[number];
/** `discount` is in hundredths of a percent: 2.5% is 250. */
export type BillLineInput = { variantId: string; quantity: number; free: number; rate: number; discount: number; gst: number };
export type BillLine = BillLineInput & { name: string; taxable: number; tax: number; total: number };
type Cancelled = { at: string; by: string; reason: string } | null;
export type Bill = {
  id: string;
  kind: "bill" | "return";
  number: string;
  vendorId: string;
  shopId: string;
  orderId: string | null;
  date: string;
  due: string;
  at: string;
  by: string;
  gstMode: GstMode;
  /** Empty when only the amount was written down. */
  lines: BillLine[];
  charges: number;
  discount: number;
  roundOff: number;
  total: number;
  photo?: string;
  note: string;
  cancelled: Cancelled;
};
export const PAY_MODES = ["cash", "upi", "bank", "cheque"] as const;
export type PayMode = (typeof PAY_MODES)[number];
/** `billId` is the bill it was paid for. That bill is settled first, and anything extra goes to the oldest one. */
export type VendorPayment = { id: string; vendorId: string; billId: string | null; date: string; at: string; by: string; amount: number; mode: PayMode; reference: string; cancelled: Cancelled };

/* Sums */

const divide = (value: bigint, by: bigint) => Number((value + by / BigInt(2)) / by);

export function lineAmounts({ quantity, rate, discount, gst }: Omit<BillLineInput, "variantId" | "free">, mode: GstMode) {
  const gross = lineTotal(rate, quantity);
  const net = gross - divide(BigInt(gross) * BigInt(discount), BigInt(10_000));
  if (mode === "none") return { taxable: net, tax: 0, total: net };
  if (mode === "included") {
    const taxable = divide(BigInt(net) * BigInt(100), BigInt(100 + gst));
    return { taxable, tax: net - taxable, total: net };
  }
  const tax = divide(BigInt(net) * BigInt(gst), BigInt(100));
  return { taxable: net, tax, total: net + tax };
}

export function billTotals(lines: BillLineInput[], mode: GstMode, { charges, discount, round }: { charges: number; discount: number; round: boolean }) {
  const amounts = lines.map((line) => lineAmounts(line, mode));
  const add = (field: "taxable" | "tax" | "total") => amounts.reduce((sum, line) => sum + line[field], 0);
  const exact = add("total") + charges - discount;
  const total = round ? Math.round(exact / 100) * 100 : exact;
  return { taxable: add("taxable"), tax: add("tax"), roundOff: total - exact, total };
}

/** What one unit really cost: after discount, with GST, spread over the free goods too. */
export function landedCost(line: BillLineInput, mode: GstMode): number | null {
  const units = line.quantity + line.free;
  return units > 0 ? divide(BigInt(lineAmounts(line, mode).total) * BigInt(ONE), BigInt(units)) : null;
}

/* Orders */

const live = <T extends { cancelled: Cancelled }>(items: T[]) => items.filter((item) => !item.cancelled);

export function receivedOn(state: State, orderId: string): ReadonlyMap<string, number> {
  const received = new Map<string, number>();
  for (const bill of live(state.bills)) {
    if (bill.orderId !== orderId) continue;
    for (const line of bill.lines) received.set(line.variantId, (received.get(line.variantId) ?? 0) + line.quantity);
  }
  return received;
}

export function orderStatus(state: State, order: Order): OrderStatus {
  if (order.stage !== "ordered") return order.stage;
  const received = receivedOn(state, order.id);
  if (order.lines.every((line) => (received.get(line.variantId) ?? 0) >= line.quantity)) return "received";
  return received.size ? "partly" : "ordered";
}

const fail = (error: Extract<Outcome, { ok: false }>["error"], variantId?: string): Outcome => ({ ok: false, error, variantId });

/** Remembers what a vendor sells from what is ordered and bought. */
function linkProducts(state: State, vendorId: string, variantIds: string[]): Vendor[] {
  const sold = variantIds.flatMap((id) => findVariant(state.products, id)?.product.id ?? []);
  return state.vendors.map((vendor) => (vendor.id === vendorId ? { ...vendor, productIds: [...new Set([...vendor.productIds, ...sold])] } : vendor));
}

export function saveVendor(state: State, vendor: Omit<Vendor, "id">, vendorId?: string): Outcome {
  const others = state.vendors.filter((item) => item.id !== vendorId);
  if (others.some((item) => (vendor.gstin && item.gstin === vendor.gstin) || item.name.toLowerCase() === vendor.name.toLowerCase())) return fail("vendorTwice");
  const id = vendorId ?? `n${state.nextId}`;
  const next = { ...vendor, id };
  const vendors = vendorId ? state.vendors.map((item) => (item.id === id ? next : item)) : [...state.vendors, next];
  return { ok: true, id, state: { ...state, vendors, nextId: state.nextId + 1 } };
}

export type OrderInput = Pick<Order, "vendorId" | "shopId" | "expected" | "note" | "lines">;

export function saveOrder(state: State, input: OrderInput, { at, by }: Actor, orderId?: string): Outcome {
  const old = state.orders.find((order) => order.id === orderId);
  if (orderId && old?.stage !== "draft") return fail("unknown");
  if (!state.vendors.some((vendor) => vendor.id === input.vendorId) || !state.shops.some((shop) => shop.id === input.shopId)) return fail("unknown");
  if (input.lines.length === 0) return fail("noItems");
  const wrong = input.lines.find((line) => !Number.isSafeInteger(line.quantity) || line.quantity <= 0);
  if (wrong) return fail("badQuantity", wrong.variantId);
  const order: Order = old ? { ...old, ...input } : { ...input, id: `o${state.nextId}`, number: nextNumber("PO", state.orders, 1), at, by, stage: "draft", reason: "" };
  const orders = old ? state.orders.map((item) => (item.id === order.id ? order : item)) : [order, ...state.orders];
  const vendors = linkProducts(state, input.vendorId, input.lines.map((line) => line.variantId));
  return { ok: true, id: order.id, state: { ...state, orders, vendors, nextId: state.nextId + 1 } };
}

/** Sends a draft, closes an order whose last goods will not come, or cancels one with nothing received. */
export function moveOrder(state: State, orderId: string, stage: "ordered" | "closed" | "cancelled", reason = ""): Outcome {
  const order = state.orders.find((item) => item.id === orderId);
  if (!order) return fail("unknown");
  const status = orderStatus(state, order);
  const allowed = { ordered: status === "draft", closed: status === "partly", cancelled: status === "draft" || status === "ordered" };
  if (!allowed[stage]) return fail("unknown");
  return { ok: true, id: orderId, state: { ...state, orders: state.orders.map((item) => (item.id === orderId ? { ...item, stage, reason } : item)) } };
}

/* Bills and returns */

export type BillInput = Pick<Bill, "kind" | "number" | "vendorId" | "shopId" | "orderId" | "date" | "due" | "gstMode" | "charges" | "discount" | "photo" | "note"> & {
  lines: BillLineInput[];
  /** The amount, for a bill without items. */
  amount: number;
  round: boolean;
  updateCost: boolean;
};

/** Saves a bill and puts its goods in stock, or a return and takes them out. All of it succeeds or none does. */
export function saveBill(state: State, input: BillInput, { at, by }: Actor): Outcome {
  const { kind, vendorId, shopId, gstMode, charges, discount, round, updateCost, amount, number, lines: typed, ...rest } = input;
  const vendor = state.vendors.find((item) => item.id === vendorId);
  if (!vendor || !state.shops.some((shop) => shop.id === shopId)) return fail("unknown");
  if (kind === "bill" && number && live(state.bills).some((bill) => bill.kind === "bill" && bill.vendorId === vendorId && bill.number.toLowerCase() === number.toLowerCase())) return fail("billTwice");

  const index = indexStock(state.entries);
  const leaving = new Map<string, number>();
  const lines: BillLine[] = [];
  for (const line of typed) {
    const found = findVariant(state.products, line.variantId);
    if (!found) return fail("unknown", line.variantId);
    if (![line.quantity, line.free, line.rate].every((value) => Number.isSafeInteger(value) && value >= 0) || line.quantity === 0) return fail("badQuantity", line.variantId);
    if (kind === "return") {
      const out = (leaving.get(line.variantId) ?? 0) + line.quantity + line.free;
      if (stockIn(index, state.shops, line.variantId, shopId) < out) return fail("notEnough", line.variantId);
      leaving.set(line.variantId, out);
    }
    lines.push({ ...line, name: variantName(found.product, found.variant), ...lineAmounts(line, gstMode) });
  }
  const sums = lines.length ? billTotals(typed, gstMode, { charges, discount, round }) : { roundOff: 0, total: amount };
  if (!Number.isSafeInteger(sums.total) || sums.total <= 0) return fail("badAmount");

  const id = `b${state.nextId}`;
  const bill: Bill = {
    ...rest, id, at, by, kind, number, vendorId, shopId, gstMode, lines,
    charges: lines.length ? charges : 0,
    discount: lines.length ? discount : 0,
    roundOff: sums.roundOff,
    total: sums.total,
    cancelled: null,
  };
  const entries = lines.map<Entry>((line, position) => ({
    id: `e${state.nextId + 1 + position}`,
    at, by, shopId,
    variantId: line.variantId,
    kind: kind === "bill" ? "purchase" : "vendorReturn",
    change: (kind === "bill" ? 1 : -1) * (line.quantity + line.free),
    reason: [vendor.name, number].filter(Boolean).join(", "),
  }));
  const costs = new Map(kind === "bill" && updateCost ? typed.map((line) => [line.variantId, landedCost(line, gstMode)]) : []);
  const products: Product[] = costs.size
    ? state.products.map((product) => ({ ...product, variants: product.variants.map((variant) => ({ ...variant, cost: costs.get(variant.id) ?? variant.cost })) }))
    : state.products;
  return {
    ok: true,
    id,
    state: {
      ...state,
      products,
      bills: [bill, ...state.bills],
      entries: [...entries, ...state.entries],
      vendors: linkProducts(state, vendorId, typed.map((line) => line.variantId)),
      nextId: state.nextId + 1 + lines.length,
    },
  };
}

/** Cancels a bill or return and moves its goods back. Refused when goods from the bill are already sold. */
export function cancelBill(state: State, billId: string, reason: string, { at, by }: Actor): Outcome {
  const bill = state.bills.find((item) => item.id === billId);
  if (!bill || bill.cancelled) return fail("unknown");
  const index = indexStock(state.entries);
  const changes = new Map<string, number>();
  for (const line of bill.lines) changes.set(line.variantId, (changes.get(line.variantId) ?? 0) + (bill.kind === "bill" ? -1 : 1) * (line.quantity + line.free));
  for (const [variantId, change] of changes) if (stockIn(index, state.shops, variantId, bill.shopId) + change < 0) return fail("alreadySold", variantId);
  const entries = [...changes].map<Entry>(([variantId, change], position) => ({ id: `e${state.nextId + position}`, at, by, shopId: bill.shopId, variantId, kind: "billCancelled", change, reason }));
  const bills = state.bills.map((item) => (item.id === billId ? { ...item, cancelled: { at, by, reason } } : item));
  return { ok: true, id: billId, state: { ...state, bills, entries: [...entries, ...state.entries], nextId: state.nextId + entries.length } };
}

/* Payments and balances */

export function payVendor(state: State, input: Pick<VendorPayment, "vendorId" | "billId" | "date" | "amount" | "mode" | "reference">, { at, by }: Actor): Outcome {
  if (!state.vendors.some((vendor) => vendor.id === input.vendorId)) return fail("unknown");
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) return fail("badAmount");
  const id = `y${state.nextId}`;
  return { ok: true, id, state: { ...state, payments: [{ ...input, id, at, by, cancelled: null }, ...state.payments], nextId: state.nextId + 1 } };
}

export function cancelPayment(state: State, paymentId: string, reason: string, { at, by }: Actor): Outcome {
  if (!state.payments.some((payment) => payment.id === paymentId && !payment.cancelled)) return fail("unknown");
  return { ok: true, id: paymentId, state: { ...state, payments: state.payments.map((item) => (item.id === paymentId ? { ...item, cancelled: { at, by, reason } } : item)) } };
}

export type AccountRow = { id: string; date: string; at: string; kind: "opening" | "bill" | "return" | "payment"; bill?: Bill; payment?: VendorPayment; change: number; balance: number };

/** The vendor's account, newest first. A positive balance is owed to the vendor, a negative one is an advance. */
export function vendorAccount(state: State, vendorId: string): AccountRow[] {
  const vendor = state.vendors.find((item) => item.id === vendorId);
  if (!vendor) return [];
  const moves: Omit<AccountRow, "balance">[] = [
    ...live(state.bills).filter((bill) => bill.vendorId === vendorId).map((bill) => ({ id: bill.id, date: bill.date, at: bill.at, kind: bill.kind, bill, change: bill.kind === "bill" ? bill.total : -bill.total })),
    ...live(state.payments).filter((payment) => payment.vendorId === vendorId).map((payment) => ({ id: payment.id, date: payment.date, at: payment.at, kind: "payment" as const, payment, change: -payment.amount })),
  ];
  // Equal times keep the bill before the payment made with it.
  moves.sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
  if (vendor.opening) moves.unshift({ id: "opening", date: "", at: "", kind: "opening", change: vendor.opening });
  let balance = 0;
  return moves.map((move) => ({ ...move, balance: (balance += move.change) })).reverse();
}

export const vendorBalance = (state: State, vendorId: string) => vendorAccount(state, vendorId)[0]?.balance ?? 0;

/** `bill` is null for the balance from before Bazaar. `days` is negative when payment is late. */
export type Due = { vendor: Vendor; bill: Bill | null; left: number; days: number | null };

/** What is still unpaid, oldest first. Money paid for one bill settles that bill. All other money and returns settle the oldest. */
export function vendorDues(state: State, vendorId: string): Due[] {
  const vendor = state.vendors.find((item) => item.id === vendorId);
  if (!vendor) return [];
  const account = vendorAccount(state, vendorId).reverse();
  const direct = new Map<string, number>();
  for (const { payment } of account) if (payment?.billId) direct.set(payment.billId, (direct.get(payment.billId) ?? 0) + payment.amount);
  const owed = account.filter((row) => row.change > 0).map(({ bill, change }) => ({ bill, change, paid: Math.min(bill ? (direct.get(bill.id) ?? 0) : 0, change) }));
  let credit = -account.reduce((sum, row) => sum + Math.min(row.change, 0), 0) - owed.reduce((sum, row) => sum + row.paid, 0);
  const dues: Due[] = [];
  for (const { bill, change, paid } of owed) {
    const used = paid + Math.min(credit, change - paid);
    credit -= used - paid;
    if (change > used) dues.push({ vendor, bill: bill ?? null, left: change - used, days: bill ? daysUntil(bill.due) : null });
  }
  return dues;
}

export const allDues = (state: State) => state.vendors.flatMap((vendor) => vendorDues(state, vendor.id));
export const isOverdue = (due: Due) => due.days !== null && due.days < 0;
export const sumDues = (dues: Due[]) => dues.reduce((sum, due) => sum + due.left, 0);

export type BillStatus = "cancelled" | "return" | "paid" | "overdue" | "partly" | "unpaid";

export function billStatus(bill: Bill, dues: Due[]): { status: BillStatus; left: number } {
  if (bill.cancelled) return { status: "cancelled", left: 0 };
  if (bill.kind === "return") return { status: "return", left: 0 };
  const due = dues.find((item) => item.bill?.id === bill.id);
  if (!due) return { status: "paid", left: 0 };
  return { status: isOverdue(due) ? "overdue" : due.left < bill.total ? "partly" : "unpaid", left: due.left };
}

/** The last bill line for an item, from one vendor or from any. */
export function lastBought(state: State, variantId: string, vendorId?: string) {
  let last: { bill: Bill; line: BillLine } | null = null;
  for (const bill of live(state.bills)) {
    if (bill.kind !== "bill" || (vendorId && bill.vendorId !== vendorId) || (last && bill.date <= last.bill.date)) continue;
    const line = bill.lines.find((item) => item.variantId === variantId);
    if (line) last = { bill, line };
  }
  return last;
}

export const dueDate = (date: string, vendor?: Pick<Vendor, "termDays">) => addDays(date, vendor?.termDays ?? 0);
