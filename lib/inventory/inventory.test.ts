import { describe, expect, it } from "vitest";
import { newAbout, ALL, bestSellers, indexStock, lowStock, recordStock, saveProduct, sell, stockIn, type Outcome, type State } from "@/lib/inventory/model";
import { formatQuantity, lineTotal, parseQuantity } from "@/lib/inventory/quantity";
import { createSampleState } from "@/lib/inventory/sample";
import { productSchema } from "@/lib/inventory/schema";
import { dayKey, daysUntil } from "@/lib/inventory/time";
import { paiseToInput, parseRupees } from "@/lib/money";

const actor = { by: "Test", at: "2026-12-16T06:00:00.000Z" };
const state = createSampleState();
const [main, station] = state.shops;
const rice = state.products.find((product) => product.name === "Basmati rice")!.variants[0];
const bulb = state.products.find((product) => product.name.startsWith("LED"))!.variants[0];
const stock = (from: State, variantId: string, scope: string) => stockIn(indexStock(from.entries), from.shops, variantId, scope);
const must = (outcome: Outcome) => {
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome.state;
};

describe("numbers", () => {
  it("reads and shows exact quantities", () => {
    expect(parseQuantity("2.5")).toBe(2500);
    expect(parseQuantity("0.001")).toBe(1);
    expect(parseQuantity("1.2345")).toBeNull();
    expect(parseQuantity("-1")).toBeNull();
    expect(formatQuantity(2500)).toBe("2.5");
    expect(formatQuantity(125000000)).toBe("1,25,000");
  });
  it("reads money without rounding errors", () => {
    expect(parseRupees("1,250.5")).toBe(125050);
    expect(parseRupees("0.29")).toBe(29);
    expect(parseRupees("1.234")).toBeNull();
    expect(paiseToInput(125050)).toBe("1250.50");
    expect(lineTotal(11000, 2500)).toBe(27500);
    expect(lineTotal(333, 500)).toBe(167);
  });
  it("uses the day in India", () => {
    expect(dayKey("2026-12-15T19:00:00Z")).toBe("2026-12-16");
    expect(daysUntil("2026-12-18", Date.parse("2026-12-15T19:00:00Z"))).toBe(2);
  });
});

describe("stock ledger", () => {
  it("never goes below zero in sample data", () => {
    for (const quantity of indexStock(state.entries).values()) expect(quantity).toBeGreaterThanOrEqual(0);
  });
  it("keeps stock separate for each shop", () => {
    const next = must(recordStock(state, { variantId: rice.id, shopId: main.id, kind: "in", quantity: 2500, reason: "Test" }, actor));
    expect(stock(next, rice.id, main.id)).toBe(stock(state, rice.id, main.id) + 2500);
    expect(stock(next, rice.id, station.id)).toBe(stock(state, rice.id, station.id));
    expect(stock(next, rice.id, ALL)).toBe(stock(state, rice.id, ALL) + 2500);
  });
  it("records a count as a difference", () => {
    const next = must(recordStock(state, { variantId: rice.id, shopId: main.id, kind: "count", quantity: 40000, reason: "Test" }, actor));
    expect(stock(next, rice.id, main.id)).toBe(40000);
    expect(next.entries[0].change).toBe(40000 - stock(state, rice.id, main.id));
    expect(next.entries).toHaveLength(state.entries.length + 1);
  });
  it("refuses to take out more than there is", () => {
    const quantity = stock(state, bulb.id, main.id) + 1;
    expect(recordStock(state, { variantId: bulb.id, shopId: main.id, kind: "out", quantity, reason: "Test" }, actor)).toMatchObject({ ok: false, error: "notEnough" });
  });
});

describe("counter sale", () => {
  it("saves all lines or none, even when one item is split over two lines", () => {
    const have = stock(state, bulb.id, main.id);
    const over = sell(state, { shopId: main.id, payment: "cash", lines: [{ variantId: rice.id, quantity: 1000 }, { variantId: bulb.id, quantity: have }, { variantId: bulb.id, quantity: 1000 }] }, actor);
    expect(over).toMatchObject({ ok: false, error: "notEnough", variantId: bulb.id });
  });
  it("uses the product price and lowers stock", () => {
    const next = must(sell(state, { shopId: main.id, payment: "upi", lines: [{ variantId: rice.id, quantity: 1500 }] }, actor));
    expect(next.sales[0].total).toBe(16500);
    expect(stock(next, rice.id, main.id)).toBe(stock(state, rice.id, main.id) - 1500);
  });
  it("rejects an empty bill", () => {
    expect(sell(state, { shopId: main.id, payment: "cash", lines: [] }, actor)).toMatchObject({ ok: false, error: "emptySale" });
  });
});

describe("products", () => {
  const form = {
    name: "Wire", unit: "metre", category: "", brand: "", gst: "18", hsn: "", lowAt: "", batch: "", expiry: "", about: newAbout(),
    variants: [{ label: "", price: "12.50", mrp: "", cost: "", sku: "", barcode: "", opening: "90.5" }],
  };
  it("keeps filled details and drops empty ones", () => {
    const about = { ...newAbout(), facts: [{ label: "Material", value: "Copper" }, { label: "Size", value: " " }] };
    expect(productSchema.parse({ ...form, about }).about.facts).toEqual([{ label: "Material", value: "Copper" }]);
    expect(productSchema.safeParse({ ...form, about: { ...newAbout(), facts: [{ label: "", value: "Copper" }] } }).error?.issues[0].path).toEqual(["about", "facts", 0, "label"]);
  });
  it("turns the form into exact numbers and opening stock", () => {
    const { gst, expiry, ...parsed } = productSchema.parse(form);
    const next = must(saveProduct(state, { ...parsed, gst: Number(gst), expiry: expiry || null, photos: [] }, main.id, actor));
    const [variant] = next.products[0].variants;
    expect(variant).toMatchObject({ price: 1250, mrp: null });
    expect(variant.sku).toMatch(/^WIR-\d+$/);
    expect(stock(next, variant.id, main.id)).toBe(90500);
  });
  it("finds mistakes", () => {
    const variant = form.variants[0];
    const paths = (input: unknown) => productSchema.safeParse(input).error?.issues.map((issue) => issue.path.join("."));
    expect(paths({ ...form, unit: "piece" })).toEqual(["variants.0.opening"]);
    expect(paths({ ...form, variants: [{ ...variant, mrp: "10" }] })).toEqual(["variants.0.price"]);
    expect(paths({ ...form, variants: [{ ...variant, label: "Red" }, { ...variant, label: "red" }] })).toEqual(["variants.1.label"]);
  });
  it("lists low stock and best sellers", () => {
    expect(lowStock(state, indexStock(state.entries), main.id).map((row) => row.product.name)).toContain("LED bulb, 9 W");
    expect(bestSellers(state, ALL, "2000-01-01").length).toBeGreaterThan(2);
  });
});
