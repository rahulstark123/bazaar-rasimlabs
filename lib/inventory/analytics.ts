import { ALL, findVariant, freeStock, isBill, stockIn, variantName, type Product, type Sale, type Scope, type Shop, type State } from "@/lib/inventory/model";
import { productRows, rangeBefore, salesIn, sumSales, type Range } from "@/lib/inventory/reports";
import { dayKey, daysAgoKey, hourOf } from "@/lib/inventory/time";
import type { WebOrder } from "@/lib/online/orders";

/** What the sales say about the business: what is changing, when it is busy, what to buy next. Plain sums, no guesses. */

/** False when the app has no sales as old as the time before, so a comparison would be unfair. */
export function canCompare(state: State, scope: Scope, range: Range): boolean {
  const { from } = rangeBefore(range);
  return state.sales.some((sale) => (scope === ALL || sale.shopId === scope) && dayKey(sale.at) <= from);
}

/** Whole percent, or null when there was nothing before. */
export const change = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

/** Bills by weekday and hour. Monday is 0. Only the hours in use are listed, from the first to the last. */
export function busyTimes(sales: Sale[]) {
  const counts = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const sale of sales.filter(isBill)) counts[(new Date(dayKey(sale.at)).getUTCDay() + 6) % 7][hourOf(sale.at)] += 1;
  const used = Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => counts.some((day) => day[hour] > 0));
  const hours = used.length ? Array.from({ length: used[used.length - 1] - used[0] + 1 }, (_, position) => used[0] + position) : [];
  let best = { day: 0, hour: hours[0] ?? 0, bills: 0 };
  counts.forEach((day, position) =>
    day.forEach((bills, hour) => {
      if (bills > best.bills) best = { day: position, hour, bills };
    }),
  );
  return { counts, hours, best };
}

export type Mover = { product: Product; now: number; before: number; difference: number };
/** Products whose sales changed the most, in money. */
export function movers(state: State, now: Sale[], before: Sale[]): { up: Mover[]; down: Mover[] } {
  const rows = new Map<string, Mover>();
  for (const { product, sales } of productRows(state, now)) rows.set(product.id, { product, now: sales, before: 0, difference: sales });
  for (const { product, sales } of productRows(state, before)) {
    const current = rows.get(product.id)?.now ?? 0;
    rows.set(product.id, { product, now: current, before: sales, difference: current - sales });
  }
  const sorted = [...rows.values()].sort((a, b) => b.difference - a.difference);
  return { up: sorted.filter((row) => row.difference > 0), down: sorted.filter((row) => row.difference < 0).reverse() };
}

const SPEED_DAYS = 30;
export type RunningOut = { product: Product; variantId: string; name: string; shop: Shop; left: number; perDay: number; days: number };

/** Goods that will finish soon if they keep selling as in the last 30 days. The soonest is first. */
export function runningOut(state: State, scope: Scope, within: number, now = Date.now()): RunningOut[] {
  const range = { from: daysAgoKey(SPEED_DAYS - 1, now), to: daysAgoKey(0, now) };
  const free = freeStock(state);
  const result: RunningOut[] = [];
  for (const shop of state.shops) {
    if (scope !== ALL && shop.id !== scope) continue;
    const sales = salesIn(state, shop.id, range);
    if (sales.length === 0) continue;
    // A shop that started last week is measured over a week, not over a month.
    const first = sales.reduce((day, sale) => (dayKey(sale.at) < day ? dayKey(sale.at) : day), range.to);
    const days = Math.max(Math.round((Date.parse(range.to) - Date.parse(first)) / 86_400_000) + 1, 7);
    const sold = new Map<string, number>();
    for (const line of sales.flatMap((sale) => sale.lines)) sold.set(line.variantId, (sold.get(line.variantId) ?? 0) + line.quantity);
    for (const [variantId, quantity] of sold) {
      const found = findVariant(state.products, variantId);
      const left = stockIn(free, state.shops, variantId, shop.id);
      if (!found || left <= 0 || quantity <= 0) continue;
      const lasts = Math.floor((left * days) / quantity);
      if (lasts <= within) result.push({ product: found.product, variantId, name: variantName(found.product, found.variant), shop, left, perDay: Math.round(quantity / days), days: lasts });
    }
  }
  return result.sort((a, b) => a.days - b.days || a.left - b.left);
}

const MIN_TOGETHER = 3;
/** Pairs of products on the same bill, the most common first. `share` is how often the first is sold with the second. */
export function boughtTogether(state: State, sales: Sale[]) {
  const alone = new Map<string, number>();
  const pairs = new Map<string, { first: string; second: string; bills: number }>();
  for (const sale of sales.filter(isBill)) {
    const ids = [...new Set(sale.lines.flatMap((line) => findVariant(state.products, line.variantId)?.product.id ?? []))].sort();
    ids.forEach((id, position) => {
      alone.set(id, (alone.get(id) ?? 0) + 1);
      for (const other of ids.slice(position + 1)) {
        const key = `${id}/${other}`;
        pairs.set(key, { first: id, second: other, bills: (pairs.get(key)?.bills ?? 0) + 1 });
      }
    });
  }
  const product = (id: string) => state.products.find((item) => item.id === id)!;
  return [...pairs.values()]
    .filter((pair) => pair.bills >= MIN_TOGETHER)
    .sort((a, b) => b.bills - a.bills)
    .map(({ first, second, bills }) => {
      // Said from the side of the product that is sold less, where the habit is stronger.
      const [a, b] = alone.get(first)! <= alone.get(second)! ? [first, second] : [second, first];
      return { first: product(a), second: product(b), bills, share: Math.round((bills / alone.get(a)!) * 100) };
    });
}

/** How the online shop does. Customers are told apart by phone number, which is never shown. */
export function onlineNumbers(state: State, scope: Scope, { from, to }: Range) {
  const mine = state.webOrders.filter((order) => scope === ALL || order.shopId === scope);
  const orders = mine.filter((order) => dayKey(order.at) >= from && dayKey(order.at) <= to);
  const count = (...statuses: WebOrder["status"][]) => orders.filter((order) => statuses.includes(order.status)).length;
  const waits = orders
    .flatMap((order) => {
      const answer = order.steps.find((step) => step.status === "accepted" || step.status === "rejected");
      return answer ? [(Date.parse(answer.at) - Date.parse(order.at)) / 60_000] : [];
    })
    .sort((a, b) => a - b);
  const reasons = new Map<string, number>();
  for (const order of orders) if (order.reason) reasons.set(order.reason, (reasons.get(order.reason) ?? 0) + 1);
  const people = new Set(orders.map((order) => order.phone));
  // Someone is back when they also ordered before, at any time.
  const back = [...people].filter((phone) => mine.filter((order) => order.phone === phone && dayKey(order.at) <= to).length > 1).length;
  return {
    orders: orders.length,
    completed: count("completed"),
    lost: count("rejected", "cancelled"),
    open: count("new", "accepted", "packed", "ready"),
    /** The middle waiting time in minutes, so one slow day does not change it. */
    wait: waits.length ? Math.round(waits[Math.floor(waits.length / 2)]) : null,
    reason: [...reasons].sort((a, b) => b[1] - a[1])[0] ?? null,
    customers: people.size,
    back,
  };
}

export const shopRows = (state: State, range: Range) => state.shops.map((shop) => ({ shop, now: sumSales(salesIn(state, shop.id, range)), before: sumSales(salesIn(state, shop.id, rangeBefore(range))) }));
