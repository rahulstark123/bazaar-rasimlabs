import type { Good } from "@/components/goods";
import { lineTotal, type Unit } from "@/lib/inventory/quantity";
import type { Bill, Order, Vendor, VendorPayment } from "@/lib/inventory/purchases";
import type { Transfer } from "@/lib/inventory/transfers";
import { isOpenWebOrder, type WebOrder } from "@/lib/online/orders";
import { freeSlug, newOnlineShop, type OnlineShop } from "@/lib/online/shop";
import { dayKey, daysUntil } from "@/lib/inventory/time";

/**
 * The rules of stock. Stock is a ledger: it is never stored as a number, only as the sum of its entries.
 * Every function is pure and returns a new state, so the server can follow the same rules later.
 */
export type Variant = { id: string; label: string; sku: string; barcode: string; mrp: number | null; price: number; cost: number | null };
/** What customers read about a product on the online shop. All of it is optional. */
export const FOODS = ["none", "veg", "nonveg"] as const;
export const TAGS = ["none", "new", "popular", "offer", "limited"] as const;
export const MAX_PHOTOS = 6;
export const MAX_FACTS = 12;
export type About = {
  description: string;
  /** Such as "Material: Cotton". */
  facts: { label: string; value: string }[];
  food: (typeof FOODS)[number];
  tag: (typeof TAGS)[number];
  /** Other names people search for, such as "chawal". Never shown. */
  searchWords: string;
};
export const newAbout = (): About => ({ description: "", facts: [], food: "none", tag: "none", searchWords: "" });

export type Product = {
  id: string;
  name: string;
  category: string;
  brand: string;
  unit: Unit;
  gst: number;
  hsn: string;
  /** A drawing, for sample products only. */
  good?: Good;
  /** The first one is the main photo. */
  photos: string[];
  about: About;
  lowAt: number;
  batch: string;
  expiry: string | null;
  variants: Variant[];
};
export const STOCK_KINDS = ["in", "out", "damage", "return", "count"] as const;
export type StockKind = (typeof STOCK_KINDS)[number];
export type EntryKind = StockKind | "opening" | "sale" | "onlineSale" | "purchase" | "vendorReturn" | "billCancelled" | "transferOut" | "transferIn" | "transferBack";
export type Entry = { id: string; at: string; shopId: string; variantId: string; kind: EntryKind; change: number; reason: string; by: string };
export type Payment = "cash" | "upi";
export type SaleLine = { variantId: string; name: string; quantity: number; price: number; total: number };
/** The cost price is kept as it was on that day, so old profit does not change when the cost does. */
export type SoldLine = SaleLine & { cost: number | null };
/** `total` includes `fee`, the delivery charge. `orderId` is set when it came from the online shop. */
export type Sale = { id: string; at: string; shopId: string; by: string; payment: Payment; lines: SoldLine[]; fee: number; total: number; orderId: string | null };
export type Shop = { id: string; name: string; city: string; online: OnlineShop };
export type Role = "owner" | "manager" | "staff";
export type Member = { id: string; name: string; phone: string; role: Role; shopIds: string[]; seesCost: boolean };

export type State = {
  products: Product[];
  entries: Entry[];
  sales: Sale[];
  shops: Shop[];
  members: Member[];
  vendors: Vendor[];
  orders: Order[];
  bills: Bill[];
  payments: VendorPayment[];
  /** Orders from customers. `orders` are the ones sent to vendors. */
  webOrders: WebOrder[];
  /** Goods sent from one shop to another. */
  transfers: Transfer[];
  nextId: number;
};
export type Scope = string;
export const ALL: Scope = "all";
export type Actor = { by: string; at: string };
export type ErrorCode = "notEnough" | "badQuantity" | "unknown" | "emptySale" | "badAmount" | "billTwice" | "vendorTwice" | "alreadySold" | "noItems" | "slug" | "slugTaken" | "noWay" | "shopPaused" | "wayOff" | "belowMinimum" | "orderMoved" | "notPaid" | "sameShop" | "wholeOnly" | "moreThanSent" | "whereIsRest" | "transferMoved";
export type Outcome = { ok: true; state: State; id: string } | { ok: false; error: ErrorCode; variantId?: string };

export const emptyState: State = { products: [], entries: [], sales: [], shops: [], members: [], vendors: [], orders: [], bills: [], payments: [], webOrders: [], transfers: [], nextId: 1 };

export type StockIndex = ReadonlyMap<string, number>;
const key = (variantId: string, shopId: string) => `${variantId}/${shopId}`;

/** Adds up the ledger once for each variant in each shop. */
export function indexStock(entries: Entry[]): StockIndex {
  const index = new Map<string, number>();
  for (const entry of entries) {
    const id = key(entry.variantId, entry.shopId);
    index.set(id, (index.get(id) ?? 0) + entry.change);
  }
  return index;
}

/** What can still be sold: the stock less the goods kept aside for open online orders. */
export function freeStock(state: Pick<State, "entries" | "webOrders">, index = indexStock(state.entries)): StockIndex {
  const free = new Map(index);
  for (const order of state.webOrders) {
    if (!isOpenWebOrder(order)) continue;
    for (const line of order.lines) {
      const id = key(line.variantId, order.shopId);
      free.set(id, Math.max((free.get(id) ?? 0) - line.quantity, 0));
    }
  }
  return free;
}

export function stockIn(index: StockIndex, shops: Shop[], variantId: string, scope: Scope): number {
  if (scope !== ALL) return index.get(key(variantId, scope)) ?? 0;
  return shops.reduce((sum, shop) => sum + (index.get(key(variantId, shop.id)) ?? 0), 0);
}

export function findVariant(products: Product[], variantId: string) {
  for (const product of products) {
    const variant = product.variants.find((item) => item.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

export const variantName = (product: Product, variant: Variant) => (variant.label ? `${product.name}, ${variant.label}` : product.name);

/** Stock in, stock out, damage and return move by `quantity`. A count sets what is there, recorded as the difference. */
export function recordStock(
  state: State,
  input: { variantId: string; shopId: string; kind: StockKind; quantity: number; reason: string },
  { at, by }: Actor,
): Outcome {
  const { variantId, shopId, kind, quantity, reason } = input;
  if (!findVariant(state.products, variantId) || !state.shops.some((shop) => shop.id === shopId)) return { ok: false, error: "unknown" };
  if (!Number.isSafeInteger(quantity) || quantity < 0 || (quantity === 0 && kind !== "count")) return { ok: false, error: "badQuantity" };
  const current = stockIn(indexStock(state.entries), state.shops, variantId, shopId);
  const change = kind === "count" ? quantity - current : kind === "in" || kind === "return" ? quantity : -quantity;
  if (current + change < 0) return { ok: false, error: "notEnough", variantId };
  const id = `e${state.nextId}`;
  const entry: Entry = { id, at, by, shopId, variantId, kind, change, reason };
  return { ok: true, id, state: { ...state, entries: [entry, ...state.entries], nextId: state.nextId + 1 } };
}

/** A counter sale. All lines succeed together or none do. Prices come from the product list, never from the screen. */
export function sell(state: State, input: { shopId: string; payment: Payment; lines: { variantId: string; quantity: number }[] }, { at, by }: Actor): Outcome {
  if (input.lines.length === 0) return { ok: false, error: "emptySale" };
  if (!state.shops.some((shop) => shop.id === input.shopId)) return { ok: false, error: "unknown" };
  const wanted = new Map<string, number>();
  for (const line of input.lines) {
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0) return { ok: false, error: "badQuantity", variantId: line.variantId };
    wanted.set(line.variantId, (wanted.get(line.variantId) ?? 0) + line.quantity);
  }
  const index = freeStock(state);
  const lines: SoldLine[] = [];
  for (const [variantId, quantity] of wanted) {
    const found = findVariant(state.products, variantId);
    if (!found) return { ok: false, error: "unknown", variantId };
    if (stockIn(index, state.shops, variantId, input.shopId) < quantity) return { ok: false, error: "notEnough", variantId };
    const { price, cost } = found.variant;
    lines.push({ variantId, name: variantName(found.product, found.variant), quantity, price, total: lineTotal(price, quantity), cost });
  }
  const id = `s${state.nextId}`;
  const sale: Sale = { id, at, by, shopId: input.shopId, payment: input.payment, orderId: null, fee: 0, lines, total: lines.reduce((sum, line) => sum + line.total, 0) };
  const entries = lines.map<Entry>((line, position) => ({
    id: `e${state.nextId + 1 + position}`,
    at,
    by,
    shopId: input.shopId,
    variantId: line.variantId,
    kind: "sale",
    change: -line.quantity,
    reason: "",
  }));
  return { ok: true, id, state: { ...state, sales: [sale, ...state.sales], entries: [...entries, ...state.entries], nextId: state.nextId + 1 + lines.length } };
}

export type NewVariant = Omit<Variant, "id"> & { id?: string; opening: number };
export type ProductInput = Omit<Product, "id" | "variants"> & { variants: NewVariant[] };

/** Adds a product, or changes one when `productId` is given. Opening stock of new variants becomes ledger entries. */
export function saveProduct(state: State, input: ProductInput, shopId: string, { at, by }: Actor, productId?: string): Outcome {
  if (productId && !state.products.some((product) => product.id === productId)) return { ok: false, error: "unknown" };
  let { nextId } = state;
  const id = productId ?? `p${nextId++}`;
  const prefix = (input.name.match(/[a-z]/gi) ?? ["X"]).slice(0, 3).join("").toUpperCase();
  const opening: Entry[] = [];
  const variants = input.variants.map(({ opening: quantity, id: variantId, ...fields }) => {
    const variant = { ...fields, id: variantId ?? `v${nextId++}` };
    if (!variant.sku) variant.sku = `${prefix}-${variant.id.slice(1).padStart(3, "0")}`;
    if (!variantId && quantity > 0) opening.unshift({ id: `e${nextId++}`, at, by, shopId, variantId: variant.id, kind: "opening", change: quantity, reason: "" });
    return variant;
  });
  const product: Product = { ...input, id, variants };
  const products = productId ? state.products.map((item) => (item.id === id ? product : item)) : [product, ...state.products];
  return { ok: true, id, state: { ...state, products, entries: [...opening, ...state.entries], nextId } };
}

/** A new shop gets its own page at once, closed until the owner opens it. */
export function addShop(state: State, shop: Pick<Shop, "name" | "city">): Outcome {
  const id = `h${state.nextId}`;
  const online = newOnlineShop(freeSlug(state.shops, shop.name));
  return { ok: true, id, state: { ...state, shops: [...state.shops, { ...shop, id, online }], nextId: state.nextId + 1 } };
}

export function saveMember(state: State, member: Omit<Member, "id">, memberId?: string): Outcome {
  const id = memberId ?? `m${state.nextId}`;
  const next = { ...member, id };
  const members = memberId ? state.members.map((item) => (item.id === id ? next : item)) : [...state.members, next];
  return { ok: true, id, state: { ...state, members, nextId: state.nextId + 1 } };
}

export type StockRow = { product: Product; variant: Variant; shop: Shop; quantity: number };

/** Goods at or below their alert level, shop by shop. A shop that never had the item is left out. */
export function lowStock(state: State, index: StockIndex, scope: Scope): StockRow[] {
  return state.shops
    .filter((shop) => scope === ALL || shop.id === scope)
    .flatMap((shop) =>
      state.products.flatMap((product) =>
        product.variants
          .filter((variant) => index.has(key(variant.id, shop.id)))
          .map((variant) => ({ product, variant, shop, quantity: stockIn(index, state.shops, variant.id, shop.id) }))
          .filter((row) => row.quantity <= product.lowAt),
      ),
    )
    .sort((a, b) => a.quantity - b.quantity);
}

const EXPIRY_ALERT_DAYS = 7;

export function expiringSoon(state: State, index: StockIndex, scope: Scope) {
  return state.products
    .filter((product) => product.expiry && product.variants.some((variant) => stockIn(index, state.shops, variant.id, scope) > 0))
    .map((product) => ({ product, days: daysUntil(product.expiry!) }))
    .filter((row) => row.days <= EXPIRY_ALERT_DAYS)
    .sort((a, b) => a.days - b.days);
}

export function salesOn(state: State, scope: Scope, day: string) {
  const sales = state.sales.filter((sale) => dayKey(sale.at) === day && (scope === ALL || sale.shopId === scope));
  return { count: sales.length, total: sales.reduce((sum, sale) => sum + sale.total, 0) };
}

/** Products by money taken since a day. */
export function bestSellers(state: State, scope: Scope, sinceDay: string, limit = 5) {
  const totals = new Map<string, { product: Product; quantity: number; total: number }>();
  for (const sale of state.sales) {
    if ((scope !== ALL && sale.shopId !== scope) || dayKey(sale.at) < sinceDay) continue;
    for (const line of sale.lines) {
      const product = findVariant(state.products, line.variantId)?.product;
      if (!product) continue;
      const row = totals.get(product.id) ?? { product, quantity: 0, total: 0 };
      totals.set(product.id, { product, quantity: row.quantity + line.quantity, total: row.total + line.total });
    }
  }
  return [...totals.values()].sort((a, b) => b.total - a.total).slice(0, limit);
}
