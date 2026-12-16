import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";
import { ALL, indexStock, saveProduct, sell, type Outcome, type State } from "@/lib/inventory/model";
import { ONE } from "@/lib/inventory/quantity";
import { buckets, byCategory, byPlace, daysIn, losses, productRows, rangeBefore, rangeOf, salesIn, stockValue, sumSales, ticks, unsold } from "@/lib/inventory/reports";
import { addDays } from "@/lib/inventory/time";
import { createSampleState } from "@/lib/inventory/sample";
import { moveWebOrder, payWebOrder, placeWebOrder } from "@/lib/online/orders";

const must = (outcome: Outcome) => {
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome.state;
};
const base = createSampleState();
const [main, station] = base.shops;
const product = (state: State, name: string) => state.products.find((item) => item.name === name)!;
const empty: State = { ...base, sales: [] };
const bulb = product(base, "LED bulb, 9 W").variants[0].id;
const dal = product(base, "Toor dal").variants[0].id;
const sale = (state: State, at: string, lines: { variantId: string; quantity: number }[], shopId = main.id) => must(sell(state, { shopId, payment: "cash", lines }, { by: "Asha", at }));
const day = { from: "2026-12-16", to: "2026-12-16" };

describe("sales and profit", () => {
  it("adds money in paise and uses the cost of that day", () => {
    const sold = sale(empty, "2026-12-16T06:00:00.000Z", [{ variantId: bulb, quantity: 2 * ONE }, { variantId: dal, quantity: 1250 }]);
    const { variants, ...rest } = product(sold, "LED bulb, 9 W");
    const dearer = must(saveProduct(sold, { ...rest, variants: variants.map((variant) => ({ ...variant, cost: 9800, opening: 0 })) }, main.id, { by: "Asha", at: "2026-12-16T07:00:00.000Z" }, rest.id));
    // 2 × (99 − 70) + 1.25 × (160 − 138)
    expect(sumSales(salesIn(dearer, ALL, day))).toEqual({ sales: 39_800, bills: 1, profit: 8_550, unknown: 0, fees: 0 });
  });
  it("leaves goods without a cost out of the profit, not out of the sales", () => {
    const { variants, ...rest } = product(empty, "LED bulb, 9 W");
    const noCost = must(saveProduct(empty, { ...rest, variants: variants.map((variant) => ({ ...variant, cost: null, opening: 0 })) }, main.id, { by: "Asha", at: "2026-12-16T05:00:00.000Z" }, rest.id));
    const sold = salesIn(sale(noCost, "2026-12-16T06:00:00.000Z", [{ variantId: bulb, quantity: ONE }]), ALL, day);
    expect(sumSales(sold)).toMatchObject({ sales: 9_900, profit: 0, unknown: 9_900 });
    expect(productRows(noCost, sold)[0]).toMatchObject({ profit: null, unknown: 9_900 });
  });
  it("uses days in India", () => {
    const sold = sale(empty, "2026-12-15T18:30:00.000Z", [{ variantId: bulb, quantity: ONE }]);
    expect(salesIn(sold, ALL, day)).toHaveLength(1);
    expect(salesIn(sold, station.id, day)).toHaveLength(0);
    expect(buckets(salesIn(sold, ALL, day), day)[0]).toMatchObject({ kind: "hour", start: "0", bills: 1 });
  });
  it("keeps delivery money apart from profit and categories", () => {
    const placed = must(placeWebOrder(empty, { shopId: main.id, way: "delivery", name: "Ravi", phone: "", address: "Lane 3", note: "", payment: "cash", cart: { [dal]: ONE } }, "2026-12-16T06:00:00.000Z"));
    const actor = { by: "Asha", at: "2026-12-16T07:00:00.000Z" };
    const { id } = placed.webOrders[0];
    const done = must(moveWebOrder(must(payWebOrder(must(moveWebOrder(placed, id, "accepted", actor)), id, "upi")), id, "completed", actor));
    const sold = salesIn(done, ALL, day);
    expect(sumSales(sold)).toMatchObject({ sales: 19_000, fees: 3_000, profit: 2_200 });
    expect(byPlace(sold)).toEqual([{ key: "online", sales: 19_000 }]);
    expect(byCategory(done, sold)).toEqual([{ key: "Grains", sales: 16_000 }]);
  });
});

describe("time", () => {
  const now = Date.parse("2026-12-16T06:00:00.000Z");
  it("makes ranges and the time before them", () => {
    expect(rangeOf("week", now)).toEqual({ from: "2026-12-10", to: "2026-12-16" });
    expect(rangeOf("thisMonth", now)).toEqual({ from: "2026-12-01", to: "2026-12-16" });
    expect(rangeBefore(rangeOf("week", now))).toEqual({ from: "2026-12-03", to: "2026-12-09" });
    expect(daysIn({ from: "2026-02-27", to: "2026-03-01" })).toBe(3);
  });
  it("groups by day, week and month without losing a sale", () => {
    const { to } = rangeOf("week");
    for (const [range, kind, count] of [
      [rangeOf("week"), "day", 7],
      [rangeOf("month"), "day", 30],
      [{ from: addDays(to, -69), to }, "week", 10],
    ] as const) {
      const sales = salesIn(base, ALL, range);
      const bars = buckets(sales, range);
      expect(bars).toHaveLength(count);
      expect(bars[0].kind).toBe(kind);
      expect(bars.reduce((sum, bar) => sum + bar.sales, 0)).toBe(sumSales(sales).sales);
    }
    const months = buckets([], { from: "2026-01-31", to: "2026-12-16" });
    expect(months.map((bar) => bar.start)).toEqual(Array.from({ length: 12 }, (_, position) => `2026-${String(position + 1).padStart(2, "0")}`));
    const weeks = buckets([], { from: "2026-10-01", to: "2026-12-16" });
    expect(weeks).toHaveLength(11);
    expect(weeks.at(-1)).toMatchObject({ kind: "week", end: "2026-12-16" });
  });
});

describe("stock in money", () => {
  const all = { from: "2000-01-01", to: "2100-01-01" };
  it("adds the shops up to the whole", () => {
    const index = indexStock(base.entries);
    const of = (scope: string) => stockValue(base, index, scope).cost;
    expect(of(main.id) + of(station.id)).toBe(of(ALL));
  });
  it("counts each loss once", () => {
    // One bulb broken, one notebook short in the count, one notebook lost on the way.
    const lost = losses(base, ALL, all);
    expect(lost.damage).toBe(product(base, "LED bulb, 9 W").variants[0].cost);
    expect(lost.transfer).toBe(4_400);
    expect(losses(base, station.id, all).transfer).toBe(0);
  });
  it("finds goods nobody bought", () => {
    const rows = unsold(base, indexStock(base.entries), base.sales, ALL);
    expect(rows.map((row) => row.product.name)).toEqual(["Mixed pickle, 400 g"]);
  });
});

it("makes clean axis steps", () => {
  expect(ticks(350_400)).toEqual([0, 100_000, 200_000, 300_000, 400_000]);
  expect(ticks(0)).toEqual([0, 100]);
  for (const max of [1, 12_345, 99_999, 1_234_567, 98_765_432]) {
    expect(ticks(max).at(-1)).toBeGreaterThanOrEqual(max);
    expect(ticks(max).length).toBeLessThanOrEqual(6);
  }
});

it("writes a table that Excel can trust", () => {
  expect(toCsv([["=SUM(A1)", 'Say "hi"', -5]])).toBe('\uFEFF"\'=SUM(A1)","Say ""hi""",-5');
});
