import { describe, expect, it } from "vitest";
import { boughtTogether, busyTimes, canCompare, change, movers, onlineNumbers, runningOut, shopRows } from "@/lib/inventory/analytics";
import { ALL, sell, type Outcome, type State } from "@/lib/inventory/model";
import { ONE } from "@/lib/inventory/quantity";
import { rangeOf, sumSales } from "@/lib/inventory/reports";
import { createSampleState } from "@/lib/inventory/sample";
import { addDays } from "@/lib/inventory/time";
import { moveWebOrder, placeWebOrder } from "@/lib/online/orders";

const must = (outcome: Outcome) => {
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome.state;
};
const base = createSampleState();
const [main] = base.shops;
const empty: State = { ...base, sales: [], webOrders: [] };
const id = (name: string) => base.products.find((item) => item.name === name)!.variants[0].id;
const rice = id("Basmati rice");
const dal = id("Toor dal");
const soap = id("Bath soap, pack of 4");
const sale = (state: State, at: string, ...lines: [string, number][]) =>
  must(sell(state, { shopId: main.id, payment: "cash", lines: lines.map(([variantId, quantity]) => ({ variantId, quantity: quantity * ONE })) }, { by: "Asha", at }));

it("compares only when there are old enough sales", () => {
  expect(canCompare(base, ALL, rangeOf("month"))).toBe(true);
  const { to } = rangeOf("month");
  expect(canCompare(base, ALL, { from: addDays(to, -89), to })).toBe(false);
  expect(change(150, 100)).toBe(50);
  expect(change(50, 100)).toBe(-50);
  expect(change(50, 0)).toBeNull();
});

it("finds the busiest hour in India's time", () => {
  // Wednesday 16 December 2026, 6:30 pm in India.
  const state = sale(sale(sale(empty, "2026-12-16T13:00:00.000Z", [rice, 1]), "2026-12-16T13:20:00.000Z", [rice, 1]), "2026-12-14T05:00:00.000Z", [rice, 1]);
  const { best, hours, counts } = busyTimes(state.sales);
  expect(best).toEqual({ day: 2, hour: 18, bills: 2 });
  expect(hours[0]).toBe(10);
  expect(hours.at(-1)).toBe(18);
  expect(counts[0][10]).toBe(1);
  expect(busyTimes([]).hours).toEqual([]);
});

it("shows what went up and down", () => {
  const { sales } = sale(empty, "2026-12-16T06:00:00.000Z", [rice, 2]);
  const old = sale(empty, "2026-12-10T06:00:00.000Z", [rice, 1], [soap, 1]).sales;
  const { up, down } = movers(base, sales, old);
  expect(up.map((row) => [row.product.name, row.difference])).toEqual([["Basmati rice", 11_000]]);
  expect(down.map((row) => [row.product.name, row.difference])).toEqual([["Bath soap, pack of 4", -14_000]]);
});

it("says how many days the goods last", () => {
  const now = Date.parse("2026-12-16T12:00:00.000Z");
  // 10 sold over 10 days is one a day.
  const state = sale(sale(empty, "2026-12-07T06:00:00.000Z", [dal, 5]), "2026-12-16T06:00:00.000Z", [dal, 5]);
  const [row] = runningOut(state, main.id, 10_000, now);
  expect(row.perDay).toBe(ONE);
  expect(row.days).toBe(Math.floor(row.left / ONE));
  expect(runningOut(state, main.id, row.days - 1, now)).toEqual([]);
  expect(runningOut(empty, ALL, 100, now)).toEqual([]);
});

it("finds goods bought together", () => {
  let state = empty;
  for (const day of ["11", "12", "13"]) state = sale(state, `2026-12-${day}T06:00:00.000Z`, [rice, 1], [dal, 1]);
  state = sale(state, "2026-12-14T06:00:00.000Z", [rice, 1], [soap, 1]);
  const pairs = boughtTogether(state, state.sales);
  expect(pairs).toHaveLength(1);
  expect(pairs[0]).toMatchObject({ bills: 3, share: 100, first: { name: "Toor dal" }, second: { name: "Basmati rice" } });
});

describe("online", () => {
  it("counts orders, waiting time and people who came back", () => {
    const range = { from: "2026-12-16", to: "2026-12-16" };
    const order = (state: State, phone: string, at: string) => must(placeWebOrder(state, { shopId: main.id, way: "pickup", name: "A", phone, address: "", note: "", payment: "cash", cart: { [rice]: ONE } }, at));
    let state = order(empty, "1", "2026-12-10T06:00:00.000Z");
    state = order(order(state, "1", "2026-12-16T06:00:00.000Z"), "2", "2026-12-16T07:00:00.000Z");
    state = must(moveWebOrder(state, state.webOrders[0].id, "rejected", { by: "Asha", at: "2026-12-16T07:08:00.000Z" }, "Shop is closed"));
    expect(onlineNumbers(state, ALL, range)).toEqual({ orders: 2, completed: 0, lost: 1, open: 1, wait: 8, reason: ["Shop is closed", 1], customers: 2, back: 1 });
  });
});

it("adds the shops up to the whole", () => {
  const range = rangeOf("month");
  const rows = shopRows(base, range);
  expect(rows.reduce((sum, row) => sum + row.now.sales, 0)).toBe(sumSales(base.sales.filter((item) => item.at >= new Date(`${range.from}T00:00:00+05:30`).toISOString())).sales);
});
