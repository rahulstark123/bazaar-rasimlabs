import { findVariant, freeStock, nextNumber, stockIn, variantName, type Actor, type Entry, type EntryKind, type Outcome, type Scope, type State, ALL } from "@/lib/inventory/model";
import { ONE, allowsDecimals } from "@/lib/inventory/quantity";

/**
 * Goods moving between two shops. They leave the first shop when sent and join the second only when received,
 * so goods on the way are in neither shop and nobody can sell them.
 */
export const LOSSES = ["lost", "stayed"] as const;
/** What happened to goods that did not arrive: gone for good, or they never left the first shop. */
export type Loss = (typeof LOSSES)[number];
export type TransferLine = { variantId: string; name: string; quantity: number; received: number };
export type Transfer = {
  id: string;
  number: string;
  fromId: string;
  toId: string;
  at: string;
  by: string;
  note: string;
  status: "sent" | "received" | "cancelled";
  lines: TransferLine[];
  /** Set only when less arrived than was sent. */
  loss: Loss | null;
  /** Why it was cancelled, or a note about the difference. */
  reason: string;
  ended: { at: string; by: string } | null;
};

export const missingIn = (transfer: Transfer) => (transfer.status === "received" ? transfer.lines.filter((line) => line.received < line.quantity) : []);
export const touches = (transfer: Transfer, scope: Scope) => scope === ALL || transfer.fromId === scope || transfer.toId === scope;

/** How much of one option is on the way to a shop, or to any shop. */
export const onTheWay = (state: State, variantIds: ReadonlySet<string>, toScope: Scope = ALL) =>
  state.transfers
    .filter((transfer) => transfer.status === "sent" && (toScope === ALL || transfer.toId === toScope))
    .flatMap((transfer) => transfer.lines)
    .reduce((sum, line) => sum + (variantIds.has(line.variantId) ? line.quantity : 0), 0);

type Move = { variantId: string; shopId: string; change: number };
const withEntries = (state: State, moves: Move[], kind: EntryKind, reason: string, { at, by }: Actor): State => {
  const entries = moves.map<Entry>((move, position) => ({ id: `e${state.nextId + position}`, at, by, kind, reason, ...move }));
  return { ...state, entries: [...entries, ...state.entries], nextId: state.nextId + entries.length };
};

export type TransferInput = { fromId: string; toId: string; note: string; lines: { variantId: string; quantity: number }[] };

/** Goods kept aside for online orders stay in the shop. All lines go together or none do. */
export function sendTransfer(state: State, { fromId, toId, note, lines: wanted }: TransferInput, actor: Actor): Outcome {
  const known = (shopId: string) => state.shops.some((shop) => shop.id === shopId);
  if (!known(fromId) || !known(toId)) return { ok: false, error: "unknown" };
  if (fromId === toId) return { ok: false, error: "sameShop" };
  if (wanted.length === 0) return { ok: false, error: "noItems" };
  const totals = new Map<string, number>();
  for (const { variantId, quantity } of wanted) {
    const found = findVariant(state.products, variantId);
    if (!found) return { ok: false, error: "unknown", variantId };
    if (!Number.isSafeInteger(quantity) || quantity <= 0) return { ok: false, error: "badQuantity", variantId };
    if (!allowsDecimals(found.product.unit) && quantity % ONE) return { ok: false, error: "wholeOnly", variantId };
    totals.set(variantId, (totals.get(variantId) ?? 0) + quantity);
  }
  const free = freeStock(state);
  const lines: TransferLine[] = [];
  for (const [variantId, quantity] of totals) {
    if (stockIn(free, state.shops, variantId, fromId) < quantity) return { ok: false, error: "notEnough", variantId };
    const { product, variant } = findVariant(state.products, variantId)!;
    lines.push({ variantId, name: variantName(product, variant), quantity, received: 0 });
  }
  const id = `t${state.nextId}`;
  const transfer: Transfer = { id, number: nextNumber("T", state.transfers, 101), fromId, toId, at: actor.at, by: actor.by, note, status: "sent", lines, loss: null, reason: "", ended: null };
  const next = { ...state, transfers: [transfer, ...state.transfers], nextId: state.nextId + 1 };
  return { ok: true, id, state: withEntries(next, lines.map((line) => ({ variantId: line.variantId, shopId: fromId, change: -line.quantity })), "transferOut", transfer.number, actor) };
}

const replace = (state: State, transfer: Transfer): State => ({ ...state, transfers: state.transfers.map((item) => (item.id === transfer.id ? transfer : item)) });

/** Adds what arrived to the second shop. When something is missing, `loss` says where it is. */
export function receiveTransfer(state: State, transferId: string, input: { received: Record<string, number>; loss: Loss | null; reason: string }, actor: Actor): Outcome {
  const transfer = state.transfers.find((item) => item.id === transferId);
  if (!transfer) return { ok: false, error: "unknown" };
  if (transfer.status !== "sent") return { ok: false, error: "transferMoved" };
  const lines: TransferLine[] = [];
  for (const line of transfer.lines) {
    const { variantId } = line;
    const received = input.received[variantId];
    if (!Number.isSafeInteger(received) || received < 0) return { ok: false, error: "badQuantity", variantId };
    if (received > line.quantity) return { ok: false, error: "moreThanSent", variantId };
    if (received % ONE && !allowsDecimals(findVariant(state.products, variantId)?.product.unit ?? "piece")) return { ok: false, error: "wholeOnly", variantId };
    lines.push({ ...line, received });
  }
  const short = lines.filter((line) => line.received < line.quantity);
  if (short.length > 0 && !input.loss) return { ok: false, error: "whereIsRest" };
  const loss = short.length > 0 ? input.loss : null;
  const done: Transfer = { ...transfer, lines, loss, reason: loss ? input.reason : "", status: "received", ended: { at: actor.at, by: actor.by } };
  let next = withEntries(replace(state, done), lines.filter((line) => line.received > 0).map((line) => ({ variantId: line.variantId, shopId: transfer.toId, change: line.received })), "transferIn", transfer.number, actor);
  if (loss === "stayed") next = withEntries(next, short.map((line) => ({ variantId: line.variantId, shopId: transfer.fromId, change: line.quantity - line.received })), "transferBack", transfer.number, actor);
  return { ok: true, id: transfer.id, state: next };
}

/** Stops a transfer that is on the way. Everything goes back to the first shop. */
export function cancelTransfer(state: State, transferId: string, reason: string, actor: Actor): Outcome {
  const transfer = state.transfers.find((item) => item.id === transferId);
  if (!transfer) return { ok: false, error: "unknown" };
  if (transfer.status !== "sent") return { ok: false, error: "transferMoved" };
  const next = replace(state, { ...transfer, status: "cancelled", reason, ended: { at: actor.at, by: actor.by } });
  return { ok: true, id: transfer.id, state: withEntries(next, transfer.lines.map((line) => ({ variantId: line.variantId, shopId: transfer.fromId, change: line.quantity })), "transferBack", transfer.number, actor) };
}
