import { ALL, creditOf, findVariant, isBill, lineNet, stockIn, type Payment, type Product, type Sale, type Scope, type SoldLine, type State, type StockIndex } from "@/lib/inventory/model";
import { lineTotal } from "@/lib/inventory/quantity";
import { addDays, dayKey, daysAgoKey, hourOf } from "@/lib/inventory/time";

/** Sums for the reports page. Days are days in India, both ends included. Money is whole paise. */
export type Range = { from: string; to: string };
export const PERIODS = ["today", "yesterday", "week", "month", "thisMonth", "custom"] as const;
export type Period = (typeof PERIODS)[number];

export function rangeOf(period: Exclude<Period, "custom">, now = Date.now()): Range {
  const today = daysAgoKey(0, now);
  switch (period) {
    case "today":
      return { from: today, to: today };
    case "yesterday":
      return { from: addDays(today, -1), to: addDays(today, -1) };
    case "week":
      return { from: addDays(today, -6), to: today };
    case "month":
      return { from: addDays(today, -29), to: today };
    case "thisMonth":
      return { from: `${today.slice(0, 8)}01`, to: today };
  }
}

export const daysIn = ({ from, to }: Range) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
/** The same number of days just before. */
export const rangeBefore = (range: Range): Range => ({ from: addDays(range.from, -daysIn(range)), to: addDays(range.from, -1) });

const within = (at: string, { from, to }: Range) => {
  const day = dayKey(at);
  return day >= from && day <= to;
};
export const salesIn = (state: State, scope: Scope, range: Range) => state.sales.filter((sale) => (scope === ALL || sale.shopId === scope) && within(sale.at, range));

/** Null when the cost was not known at the time of the sale. */
export const lineProfit = (line: SoldLine) => (line.cost === null ? null : lineNet(line) - Math.sign(line.quantity) * lineTotal(line.cost, Math.abs(line.quantity)));

/** `unknown` is the money from goods without a cost price. It is in the sales but not in the profit. */
export type Sums = { sales: number; bills: number; profit: number; unknown: number; fees: number };
export function sumSales(sales: Sale[]): Sums {
  const sums: Sums = { sales: 0, bills: sales.filter(isBill).length, profit: 0, unknown: 0, fees: 0 };
  for (const sale of sales) {
    sums.sales += sale.total;
    sums.fees += sale.fee;
    for (const line of sale.lines) {
      const profit = lineProfit(line);
      if (profit === null) sums.unknown += lineNet(line);
      else sums.profit += profit;
    }
  }
  return sums;
}

export type Bucket = Sums & { kind: "hour" | "day" | "week" | "month"; start: string; end: string };
const MAX_DAYS = 31;
const MAX_WEEK_DAYS = 182;

/** One bar for each hour, day, week or month, whichever keeps the chart readable. Empty ones are kept. */
export function buckets(sales: Sale[], range: Range): Bucket[] {
  const days = daysIn(range);
  const groups = new Map<string, Sale[]>();
  const put = (key: string, sale: Sale) => groups.set(key, [...(groups.get(key) ?? []), sale]);
  const make = (kind: Bucket["kind"], start: string, end: string): Bucket => ({ kind, start, end, ...sumSales(groups.get(start) ?? []) });
  if (days === 1) {
    for (const sale of sales) put(String(hourOf(sale.at)), sale);
    const hours = [...groups.keys()].map(Number);
    // The usual shop day, made longer when something sold outside it.
    const first = Math.min(9, ...hours);
    const last = Math.max(20, ...hours);
    return Array.from({ length: last - first + 1 }, (_, position) => make("hour", String(first + position), String(first + position + 1)));
  }
  if (days > MAX_WEEK_DAYS) {
    for (const sale of sales) put(dayKey(sale.at).slice(0, 7), sale);
    const months: Bucket[] = [];
    for (let month = range.from.slice(0, 7); month <= range.to.slice(0, 7); month = addDays(`${month}-28`, 5).slice(0, 7)) months.push(make("month", month, month));
    return months;
  }
  const size = days > MAX_DAYS ? 7 : 1;
  for (const sale of sales) put(addDays(range.from, Math.floor((Date.parse(dayKey(sale.at)) - Date.parse(range.from)) / 86_400_000 / size) * size), sale);
  return Array.from({ length: Math.ceil(days / size) }, (_, position) => {
    const start = addDays(range.from, position * size);
    const end = addDays(start, size - 1);
    return make(size === 1 ? "day" : "week", start, end > range.to ? range.to : end);
  });
}

/** `profit` is null when no sale of the product had a cost price. */
export type ProductRow = { product: Product; quantity: number; sales: number; profit: number | null; unknown: number };
export function productRows(state: State, sales: Sale[]): ProductRow[] {
  const rows = new Map<string, ProductRow>();
  for (const line of sales.flatMap((sale) => sale.lines)) {
    const product = findVariant(state.products, line.variantId)?.product;
    if (!product) continue;
    const row = rows.get(product.id) ?? { product, quantity: 0, sales: 0, profit: null, unknown: 0 };
    const profit = lineProfit(line);
    rows.set(product.id, {
      product,
      quantity: row.quantity + line.quantity,
      sales: row.sales + lineNet(line),
      profit: profit === null ? row.profit : (row.profit ?? 0) + profit,
      unknown: row.unknown + (profit === null ? lineNet(line) : 0),
    });
  }
  // Goods that all came back are left out.
  return [...rows.values()].filter((row) => row.quantity !== 0 || row.sales !== 0);
}

export type Share = { key: string; sales: number };
function shares(sales: Sale[], read: (sale: Sale) => [key: string, amount: number][]): Share[] {
  const sums = new Map<string, number>();
  for (const [key, amount] of sales.flatMap(read)) sums.set(key, (sums.get(key) ?? 0) + amount);
  return [...sums].map(([key, amount]) => ({ key, sales: amount })).filter((share) => share.sales > 0).sort((a, b) => b.sales - a.sales);
}
export const byShop = (sales: Sale[]) => shares(sales, (sale) => [[sale.shopId, sale.total]]);
export const byPayment = (sales: Sale[]) => shares(sales, (sale) => [["cash", sale.paid.cash], ["upi", sale.paid.upi], ["credit", creditOf(sale)]]) as { key: Payment | "credit"; sales: number }[];
export const byPlace = (sales: Sale[]) => shares(sales, (sale) => [[sale.orderId ? "online" : "counter", sale.total]]) as { key: "online" | "counter"; sales: number }[];
export const byPerson = (sales: Sale[]) => shares(sales, (sale) => [[sale.by, sale.total]]);
/** Delivery money is left out, because it belongs to no category. */
export const byCategory = (state: State, sales: Sale[]) => shares(sales, (sale) => sale.lines.map((line) => [findVariant(state.products, line.variantId)?.product.category ?? "", lineNet(line)]));

const shopIds = (state: State, scope: Scope) => state.shops.filter((shop) => scope === ALL || shop.id === scope).map((shop) => shop.id);

/** Goods on the shelf that nobody bought in this time, the most money first. `value` is null without a cost price. */
export function unsold(state: State, index: StockIndex, sales: Sale[], scope: Scope) {
  const sold = new Set(sales.filter(isBill).flatMap((sale) => sale.lines.map((line) => findVariant(state.products, line.variantId)?.product.id)));
  return state.products
    .filter((product) => !sold.has(product.id))
    .map((product) => {
      let quantity = 0;
      let value: number | null = null;
      for (const variant of product.variants) {
        const left = stockIn(index, state.shops, variant.id, scope);
        quantity += left;
        if (variant.cost !== null && left > 0) value = (value ?? 0) + lineTotal(variant.cost, left);
      }
      return { product, quantity, value };
    })
    .filter((row) => row.quantity > 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
}

/** What the goods on the shelves cost, and what they sell for. `noCost` counts goods left out of `cost`. */
export function stockValue(state: State, index: StockIndex, scope: Scope) {
  const value = { cost: 0, price: 0, noCost: 0 };
  for (const variant of state.products.flatMap((product) => product.variants)) {
    const left = stockIn(index, state.shops, variant.id, scope);
    if (left <= 0) continue;
    value.price += lineTotal(variant.price, left);
    if (variant.cost === null) value.noCost += 1;
    else value.cost += lineTotal(variant.cost, left);
  }
  return value;
}

/** Goods gone without a sale, at today's cost price: damaged, fewer found when counted, lost between shops. */
export function losses(state: State, scope: Scope, range: Range) {
  const result = { damage: 0, count: 0, transfer: 0, noCost: 0 };
  const add = (kind: "damage" | "count" | "transfer", variantId: string, quantity: number) => {
    const cost = findVariant(state.products, variantId)?.variant.cost ?? null;
    if (cost === null) result.noCost += 1;
    else result[kind] += lineTotal(cost, quantity);
  };
  const shops = new Set(shopIds(state, scope));
  for (const entry of state.entries) {
    if (shops.has(entry.shopId) && entry.change < 0 && (entry.kind === "damage" || entry.kind === "count") && within(entry.at, range)) add(entry.kind, entry.variantId, -entry.change);
  }
  // Counted for the shop that sent the goods, so they are never counted twice.
  for (const transfer of state.transfers) {
    if (transfer.loss !== "lost" || !transfer.ended || !shops.has(transfer.fromId) || !within(transfer.ended.at, range)) continue;
    for (const line of transfer.lines) if (line.received < line.quantity) add("transfer", line.variantId, line.quantity - line.received);
  }
  return result;
}

/** Clean steps for an axis: 0, 1,000, 2,000. The last one is at or above `max`. */
export function ticks(max: number): number[] {
  const rupees = Math.max(Math.ceil(max / 100), 1);
  const power = 10 ** Math.floor(Math.log10(rupees));
  const step = [0.25, 0.5, 1, 2, 2.5, 5].map((size) => size * power).find((size) => size >= 1 && Number.isInteger(size) && rupees / size <= 4) ?? Math.max(power * 5, 1);
  return Array.from({ length: Math.ceil(rupees / step) + 1 }, (_, position) => position * step * 100);
}
