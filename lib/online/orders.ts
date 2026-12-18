import { indexStock, findVariant, freeStock, nextNumber, stockIn, type Actor, type Entry, type Outcome, type Payment, type SaleLine, type State } from "@/lib/inventory/model";
import { ONE, allowsDecimals } from "@/lib/inventory/quantity";
import { cartTotals, readCart, type Cart } from "@/lib/online/shop";

/**
 * Orders customers place on a shop's page. Goods are kept aside from the moment an order comes in.
 * They leave the stock, and the sale is counted, only when the order is completed.
 */
export const OPEN_STEPS = ["new", "accepted", "packed", "ready"] as const;
export type OpenStep = (typeof OPEN_STEPS)[number];
export type WebStatus = OpenStep | "completed" | "rejected" | "cancelled";
export type Way = "pickup" | "delivery";
export type WebOrder = {
  id: string;
  number: string;
  shopId: string;
  at: string;
  way: Way;
  name: string;
  phone: string;
  address: string;
  note: string;
  /** How the customer wants to pay. After the money came, how they did pay. */
  payment: Payment;
  paid: boolean;
  lines: SaleLine[];
  fee: number;
  total: number;
  status: WebStatus;
  /** Why it was rejected or cancelled. */
  reason: string;
  steps: { status: WebStatus; at: string; by: string }[];
};

export const isOpenWebOrder = (order: Pick<WebOrder, "status">) => (OPEN_STEPS as readonly WebStatus[]).includes(order.status);
export const nextStep = (status: WebStatus): WebStatus | null => ({ new: "accepted", accepted: "packed", packed: "ready", ready: "completed" } as Partial<Record<WebStatus, WebStatus>>)[status] ?? null;

export type WebOrderInput = Pick<WebOrder, "way" | "name" | "phone" | "address" | "note" | "payment"> & { shopId: string; cart: Cart };

/** Everything is checked again here, and prices come from the product list, because a cart can be old. */
export function placeWebOrder(state: State, { shopId, cart, ...customer }: WebOrderInput, at: string): Outcome {
  const shop = state.shops.find((item) => item.id === shopId);
  if (!shop || !shop.online.live) return { ok: false, error: "unknown" };
  if (shop.online.paused) return { ok: false, error: "shopPaused" };
  if (!shop.online[customer.way]) return { ok: false, error: "wayOff" };
  if (!state.pay.online[customer.payment]) return { ok: false, error: "payOff" };
  const lines = readCart(state, freeStock(state), shop, cart);
  if (lines.length === 0) return { ok: false, error: "emptySale" };
  for (const { variantId, product, quantity, short } of lines) {
    if (!Number.isSafeInteger(quantity) || quantity <= 0 || (!allowsDecimals(product.unit) && quantity % ONE)) return { ok: false, error: "badQuantity", variantId };
    if (short) return { ok: false, error: "notEnough", variantId };
  }
  const { fee, total, missing } = cartTotals(lines, shop.online, customer.way);
  if (missing > 0) return { ok: false, error: "belowMinimum" };
  const id = `w${state.nextId}`;
  const order: WebOrder = {
    ...customer,
    address: customer.way === "delivery" ? customer.address : "",
    id,
    number: nextNumber("B", state.webOrders, 101),
    shopId,
    at,
    paid: false,
    lines: lines.map(({ variantId, name, quantity, total: price }) => ({ variantId, name, quantity, price: findVariant(state.products, variantId)!.variant.price, total: price })),
    fee,
    total,
    status: "new",
    reason: "",
    steps: [{ status: "new", at, by: "" }],
  };
  return { ok: true, id, state: { ...state, webOrders: [order, ...state.webOrders], nextId: state.nextId + 1 } };
}

const change = (state: State, order: WebOrder): State => ({ ...state, webOrders: state.webOrders.map((item) => (item.id === order.id ? order : item)) });

/** Moves an order forward, or ends it. An accepted order may skip steps, because a small order is often packed and gone at once. */
export function moveWebOrder(state: State, orderId: string, to: WebStatus, { at, by }: Actor, reason = ""): Outcome {
  const order = state.webOrders.find((item) => item.id === orderId);
  if (!order) return { ok: false, error: "unknown" };
  const from = (OPEN_STEPS as readonly WebStatus[]).indexOf(order.status);
  const target = to === "completed" ? OPEN_STEPS.length : (OPEN_STEPS as readonly WebStatus[]).indexOf(to);
  const allowed = from >= 0 && (to === "rejected" ? from === 0 : to === "cancelled" ? from > 0 : from === 0 ? to === "accepted" : target > from);
  if (!allowed) return { ok: false, error: "orderMoved" };
  const moved: WebOrder = { ...order, status: to, reason, steps: [...order.steps, { status: to, at, by }] };
  if (to !== "completed") return { ok: true, id: order.id, state: change(state, moved) };

  if (!order.paid) return { ok: false, error: "notPaid" };
  const index = indexStock(state.entries);
  const missing = order.lines.find((line) => stockIn(index, state.shops, line.variantId, order.shopId) < line.quantity);
  if (missing) return { ok: false, error: "notEnough", variantId: missing.variantId };
  const entries = order.lines.map<Entry>((line, position) => ({
    id: `e${state.nextId + 1 + position}`, at, by, shopId: order.shopId, variantId: line.variantId, kind: "onlineSale", change: -line.quantity, reason: order.number,
  }));
  const sale = { id: `s${state.nextId}`, at, by, shopId: order.shopId, number: order.number, discount: 0, paid: { cash: 0, upi: 0, [order.payment]: order.total }, customerId: null, returnOf: null, cancelled: null, reason: "", orderId: order.id, fee: order.fee, lines: order.lines.map((line) => ({ ...line, cost: findVariant(state.products, line.variantId)?.variant.cost ?? null, off: 0 })), total: order.total };
  return { ok: true, id: order.id, state: { ...change(state, moved), sales: [sale, ...state.sales], entries: [...entries, ...state.entries], nextId: state.nextId + 1 + entries.length } };
}

/** The owner says the money came. Nothing is taken from the customer by the app. */
export function payWebOrder(state: State, orderId: string, payment: Payment): Outcome {
  const order = state.webOrders.find((item) => item.id === orderId);
  if (!order) return { ok: false, error: "unknown" };
  if (!isOpenWebOrder(order) || order.status === "new") return { ok: false, error: "orderMoved" };
  return { ok: true, id: order.id, state: change(state, { ...order, paid: true, payment }) };
}
