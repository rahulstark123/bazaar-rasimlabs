import { busyTimes, canCompare, change, movers, onlineNumbers, runningOut } from "@/lib/inventory/analytics";
import { ALL, freeStock, indexStock, lowStock, stockIn, variantName, type Scope, type State } from "@/lib/inventory/model";
import { moneyToCollect } from "@/lib/inventory/customers";
import { allDues, isOverdue, sumDues } from "@/lib/inventory/purchases";
import { formatQuantity } from "@/lib/inventory/quantity";
import { byCategory, byPayment, byPlace, productRows, rangeBefore, rangeOf, salesIn, stockValue, sumSales, unsold, type Range } from "@/lib/inventory/reports";
import { addDays, dayKey, formatLongDate, formatTime } from "@/lib/inventory/time";
import { MAX_FACTS_TEXT, PLACES } from "@/lib/ai/tasks";
import { formatPaise } from "@/lib/money";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const hour = (value: number) => `${value % 12 || 12} ${value % 24 < 12 ? "am" : "pm"}`;

/** Jobs worth doing, found by the app's own rules. The AI only chooses and words them, so it cannot give bad advice. Empty when all is fine. */
export function jobFacts(state: State, scope: Scope, now = Date.now()): string {
  const index = indexStock(state.entries);
  const month = rangeOf("month", now);
  const sales = salesIn(state, scope, month);
  const jobs: string[] = [];
  const add = (place: (typeof PLACES)[number], job: string, fact: string) => jobs.push(`${place} | ${job} | ${fact}`);

  const waiting = state.webOrders.filter((order) => order.status === "new" && (scope === ALL || order.shopId === scope)).length;
  if (waiting) add("orders", "Answer new online orders", `${waiting} new ${waiting === 1 ? "order is" : "orders are"} waiting`);
  const late = allDues(state).filter((due) => isOverdue(due) && (scope === ALL || !due.bill || due.bill.shopId === scope));
  if (late.length) add("vendors", "Pay late vendor bills", `${formatPaise(sumDues(late))} is late on ${late.length} ${late.length === 1 ? "bill" : "bills"}`);
  const collect = moneyToCollect(state);
  if (collect.total) add("customers", "Collect money from customers", `${formatPaise(collect.total)} is still to come from ${collect.people} ${collect.people === 1 ? "customer" : "customers"}`);
  const ending = runningOut(state, scope, 14, now).slice(0, 3);
  for (const row of ending) add("vendors", `Order ${row.name} for ${row.shop.name}`, `${formatQuantity(row.left)} ${row.product.unit} left, will finish in about ${row.days} days`);
  for (const row of lowStock(state, index, scope).filter((low) => !ending.some((end) => end.name === variantName(low.product, low.variant))).slice(0, 2)) {
    add("vendors", `Order ${variantName(row.product, row.variant)} for ${row.shop.name}`, `only ${formatQuantity(row.quantity)} ${row.product.unit} left, below the alert level`);
  }
  for (const row of unsold(state, index, sales, scope).slice(0, 2)) {
    add("products", `Show ${row.product.name} in front or lower its price`, `none sold in 30 days, ${formatQuantity(row.quantity)} ${row.product.unit} on the shelf${row.value === null ? "" : `, worth ${formatPaise(row.value)} at cost`}`);
  }
  if (canCompare(state, scope, month)) {
    for (const row of movers(state, sales, salesIn(state, scope, rangeBefore(month))).down.slice(0, 1)) add("reports", `See why ${row.product.name} sells less`, `sales changed by ${formatPaise(row.difference)} against the 30 days before`);
  }
  return jobs.join("\n").slice(0, MAX_FACTS_TEXT);
}

/**
 * The shop's numbers as short lines for the AI. The app does every sum, because an AI makes mistakes with numbers.
 * Customers, staff and vendors are never named, and no phone number, address or bank detail is added.
 */
export function shopFacts(state: State, scope: Scope, now = Date.now()): string {
  const at = new Date(now).toISOString();
  const today = dayKey(now);
  const index = indexStock(state.entries);
  const free = freeStock(state, index);
  const month = rangeOf("month", now);
  const sales = salesIn(state, scope, month);
  const sums = (name: string, range: Range) => {
    const { sales: total, bills, profit } = sumSales(salesIn(state, scope, range));
    return `${name}: sales ${formatPaise(total)}, profit ${formatPaise(profit)}, ${bills} bills`;
  };
  const lines: string[] = [
    `Now: ${formatLongDate(at)}, ${formatTime(at)}`,
    `Shown: ${scope === ALL ? `all shops (${state.shops.map((shop) => shop.name).join(", ")})` : state.shops.find((shop) => shop.id === scope)?.name}`,
    "Profit is selling price less cost price, after discounts and returns. The word credit means the customer pays later. Rent, salaries and GST are not taken out.",
    sums("Today so far", { from: today, to: today }),
    sums("Yesterday", rangeOf("yesterday", now)),
    sums("Last 7 days", rangeOf("week", now)),
    sums("7 days before that", rangeBefore(rangeOf("week", now))),
    sums("Last 30 days", month),
    sums("This month so far", { from: `${today.slice(0, 8)}01`, to: today }),
  ];
  if (canCompare(state, scope, month)) {
    const older = salesIn(state, scope, rangeBefore(month));
    const percent = change(sumSales(sales).sales, sumSales(older).sales);
    lines.push(`${sums("30 days before that", rangeBefore(month))}${percent === null ? "" : `. Sales changed by ${percent}%`}`);
    const { up, down } = movers(state, sales, older);
    if (up.length) lines.push(`Selling more than before: ${up.slice(0, 3).map((row) => `${row.product.name} +${formatPaise(row.difference)}`).join("; ")}`);
    if (down.length) lines.push(`Selling less than before: ${down.slice(0, 3).map((row) => `${row.product.name} ${formatPaise(row.difference)}`).join("; ")}`);
  }
  if (scope === ALL && state.shops.length > 1) for (const shop of state.shops) lines.push(`${shop.name}, last 30 days: sales ${formatPaise(sumSales(salesIn(state, shop.id, month)).sales)}`);
  lines.push(`Last 7 days one by one: ${Array.from({ length: 7 }, (_, back) => addDays(today, -back)).map((day) => `${day} ${formatPaise(sumSales(salesIn(state, scope, { from: day, to: day })).sales)}`).join("; ")}`);
  const share = (rows: { key: string; sales: number }[]) => rows.map((row) => `${row.key || "other"} ${formatPaise(row.sales)}`).join("; ");
  if (sales.length) {
    lines.push(`Paid by, last 30 days: ${share(byPayment(sales))}`, `Sold at, last 30 days: ${share(byPlace(sales))}`, `Categories, last 30 days: ${share(byCategory(state, sales).slice(0, 8))}`);
    const { best } = busyTimes(sales);
    lines.push(`Busiest hour, last 30 days: ${DAYS[best.day]} ${hour(best.hour)} to ${hour(best.hour + 1)}`);
  }
  const ending = runningOut(state, scope, 14, now).slice(0, 8);
  lines.push(`Will finish soon: ${ending.map((row) => `${row.name} at ${row.shop.name}, ${formatQuantity(row.left)} ${row.product.unit} left, about ${row.days} days`).join("; ") || "nothing"}`);
  const low = lowStock(state, index, scope).slice(0, 8);
  lines.push(`Below the alert level: ${low.map((row) => `${variantName(row.product, row.variant)} at ${row.shop.name}, ${formatQuantity(row.quantity)} ${row.product.unit}`).join("; ") || "nothing"}`);
  const slow = unsold(state, index, sales, scope).slice(0, 6);
  lines.push(`Not sold in 30 days: ${slow.map((row) => `${row.product.name}, ${formatQuantity(row.quantity)} ${row.product.unit}${row.value === null ? "" : ` worth ${formatPaise(row.value)} at cost`}`).join("; ") || "nothing"}`);
  const value = stockValue(state, index, scope);
  lines.push(`Stock value: ${formatPaise(value.cost)} at cost, ${formatPaise(value.price)} at selling price`);
  const dues = allDues(state).filter(({ bill }) => scope === ALL || !bill || bill.shopId === scope);
  const late = dues.filter(isOverdue);
  lines.push(`To pay vendors: ${formatPaise(sumDues(dues))}, of which late: ${formatPaise(sumDues(late))} on ${late.length} bills`);
  const collect = moneyToCollect(state);
  lines.push(`Customers who pay later owe the shop: ${formatPaise(collect.total)}, from ${collect.people} people`);
  const online = onlineNumbers(state, scope, month);
  lines.push(`Online orders, last 30 days: ${online.orders}, completed ${online.completed}, rejected or cancelled ${online.lost}, open ${online.open}. New and waiting for an answer: ${state.webOrders.filter((order) => order.status === "new" && (scope === ALL || order.shopId === scope)).length}`);

  // The product list comes last, best sellers first, so a long one is cut where it matters least.
  const rows = new Map(productRows(state, sales).map((row) => [row.product.id, row]));
  const products = [...state.products].sort((a, b) => (rows.get(b.id)?.sales ?? 0) - (rows.get(a.id)?.sales ?? 0));
  lines.push("Products: name; stock on shelf; price; sold in 30 days; sales; profit");
  let length = lines.join("\n").length;
  for (const product of products) {
    const row = rows.get(product.id);
    const left = product.variants.reduce((sum, variant) => sum + stockIn(free, state.shops, variant.id, scope), 0);
    const line = `${product.name}; ${formatQuantity(left)} ${product.unit}; ${[...new Set(product.variants.map((variant) => formatPaise(variant.price)))].join(" or ")}; ${formatQuantity(row?.quantity ?? 0)}; ${formatPaise(row?.sales ?? 0)}; ${row?.profit == null ? "not known" : formatPaise(row.profit)}`;
    length += line.length + 1;
    if (length > MAX_FACTS_TEXT) break;
    lines.push(line);
  }
  return lines.join("\n").slice(0, MAX_FACTS_TEXT);
}
