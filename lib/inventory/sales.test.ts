import { describe, expect, it } from "vitest";
import { newCheckout, settle } from "@/lib/inventory/checkout";
import { customerAccount, customerBalance, deleteCustomer, moneyToCollect, owedSince, saveCustomer, takePayment } from "@/lib/inventory/customers";
import { ALL, creditOf, indexStock, lineNet, sell, stockIn, type Outcome, type State } from "@/lib/inventory/model";
import { byPayment, losses, productRows, rangeOf, salesIn, sumSales } from "@/lib/inventory/reports";
import { createSampleState } from "@/lib/inventory/sample";
import { leftOn, planReturn, returnSale } from "@/lib/inventory/sales";
import { deleteShop } from "@/lib/inventory/shops";

const at = new Date().toISOString();
const actor = { at, by: "Test" };
const ok = (outcome: Outcome) => {
  if (!outcome.ok) throw new Error(outcome.error);
  return { state: outcome.state, id: outcome.id };
};
const base: State = { ...createSampleState(), sales: [], customers: [], customerPayments: [] };
const shopId = base.shops[0].id;
const variant = (name: string) => base.products.find((product) => product.name.startsWith(name))!.variants[0];
const rice = variant("Basmati rice");
const bread = variant("Bread");
const withCustomer = ok(saveCustomer(base, { name: "Ravi", phone: "", address: "", note: "", opening: 0 }));
const customerId = withCustomer.id;
const lines = [{ variantId: rice.id, quantity: 3000 }, { variantId: bread.id, quantity: 1000 }]; // 330 + 45 rupees
const today = rangeOf("today");
const sale = (state: State, id: string) => state.sales.find((item) => item.id === id)!;
const stock = (state: State, variantId: string) => stockIn(indexStock(state.entries), state.shops, variantId, shopId);
const back = { cancel: false, restock: true, mode: "cash" as const, reason: "" };

describe("a sale", () => {
  it("shares the discount over the lines without losing a paisa", () => {
    const sold = ok(sell(base, { shopId, lines, discount: 1001, paid: "cash" }, actor));
    const bill = sale(sold.state, sold.id);
    expect(bill.total).toBe(37500 - 1001);
    expect(bill.lines.reduce((sum, line) => sum + lineNet(line), 0)).toBe(bill.total);
    expect(sumSales([bill]).profit).toBe(bill.total - 3 * rice.cost! - bread.cost!);
  });
  it("keeps the parts of a round discount in whole rupees", () => {
    const sold = ok(sell(base, { shopId, lines, discount: 2000, paid: "cash" }, actor));
    expect(sale(sold.state, sold.id).lines.map((line) => line.off)).toEqual([1700, 300]);
  });
  it("can be paid in two ways, and needs a name for credit", () => {
    const sold = ok(sell(base, { shopId, lines, paid: { cash: 10000, upi: 27500 } }, actor));
    expect(byPayment(sold.state.sales)).toEqual([{ key: "upi", sales: 27500 }, { key: "cash", sales: 10000 }]);
    expect(sell(base, { shopId, lines, paid: { cash: 10000, upi: 0 } }, actor)).toMatchObject({ error: "whoOwes" });
    expect(sell(base, { shopId, lines, paid: { cash: 40000, upi: 0 } }, actor)).toMatchObject({ error: "paidTooMuch" });
    expect(sell(base, { shopId, lines, discount: 37501, paid: "cash" }, actor)).toMatchObject({ error: "badDiscount" });
  });
});

describe("credit", () => {
  const first = ok(sell(withCustomer.state, { shopId, lines, paid: { cash: 7500, upi: 0 }, customerId }, actor));
  it("is what was not paid, and goes down with payments", () => {
    expect(customerBalance(first.state, customerId)).toBe(30000);
    expect(moneyToCollect(first.state)).toEqual({ total: 30000, people: 1 });
    expect(owedSince(first.state, customerId)).toBe(at);
    const paid = ok(takePayment(first.state, { customerId, shopId, amount: 35000, mode: "upi", note: "" }, actor)).state;
    expect(customerBalance(paid, customerId)).toBe(-5000);
    expect(moneyToCollect(paid)).toEqual({ total: 0, people: 0 });
    expect(owedSince(paid, customerId)).toBeNull();
    expect(customerAccount(paid, customerId)).toHaveLength(2);
  });
  it("is settled first when goods come back, and only the rest is given back", () => {
    const bill = sale(first.state, first.id);
    expect(planReturn(first.state, bill, { cancel: true, lines: [] })).toMatchObject({ total: 37500, credit: 30000, refund: 7500 });
    const after = ok(returnSale(first.state, { ...back, saleId: first.id, cancel: true, lines: [] }, actor)).state;
    expect(customerBalance(after, customerId)).toBe(0);
    expect(byPayment(after.sales)).toEqual([]);
  });
  it("stays when the shop is deleted, and goes with the customer", () => {
    expect(customerBalance(ok(deleteShop(first.state, shopId, actor)).state, customerId)).toBe(30000);
    const after = ok(deleteCustomer(first.state, customerId)).state;
    expect(JSON.stringify(after)).not.toContain("Ravi");
    expect(sumSales(after.sales).sales).toBe(37500);
  });
  it("does not allow one phone number twice", () => {
    const person = { name: "A", phone: "+919000000099", address: "", note: "", opening: 0 };
    expect(saveCustomer(ok(saveCustomer(base, person)).state, { ...person, name: "B" })).toMatchObject({ error: "customerTwice" });
  });
});

describe("goods that come back", () => {
  const sold = ok(sell(base, { shopId, lines, discount: 1000, paid: "cash" }, actor));
  it("go back to the shelf and out of the reports", () => {
    const part = ok(returnSale(sold.state, { ...back, saleId: sold.id, lines: [{ variantId: rice.id, quantity: 1000 }] }, actor)).state;
    expect(stock(part, rice.id)).toBe(stock(sold.state, rice.id) + 1000);
    expect(productRows(part, part.sales).find((row) => row.product.name === "Basmati rice")!.quantity).toBe(2000);
    expect(sumSales(part.sales).bills).toBe(1);
    const rest = ok(returnSale(part, { ...back, saleId: sold.id, cancel: true, lines: [] }, actor)).state;
    expect(stock(rest, rice.id)).toBe(stock(base, rice.id));
    expect(stock(rest, bread.id)).toBe(stock(base, bread.id));
    expect(sumSales(rest.sales)).toEqual({ sales: 0, bills: 0, profit: 0, unknown: 0, fees: 0 });
    expect(productRows(rest, rest.sales)).toEqual([]);
    expect(leftOn(rest, sale(rest, sold.id)).every((row) => row.quantity === 0 && row.net === 0)).toBe(true);
    expect(returnSale(rest, { ...back, saleId: sold.id, cancel: true, lines: [] }, actor)).toMatchObject({ error: "saleCancelled" });
  });
  it("are a loss when they cannot be sold again", () => {
    const before = losses(sold.state, ALL, today).damage;
    const after = ok(returnSale(sold.state, { ...back, restock: false, saleId: sold.id, lines: [{ variantId: bread.id, quantity: 1000 }] }, actor)).state;
    expect(stock(after, bread.id)).toBe(stock(sold.state, bread.id));
    expect(losses(after, ALL, today).damage - before).toBe(bread.cost);
  });
  it("cannot be more than was sold", () => {
    expect(returnSale(sold.state, { ...back, saleId: sold.id, lines: [{ variantId: rice.id, quantity: 3001 }] }, actor)).toMatchObject({ error: "moreThanSold" });
    expect(returnSale(sold.state, { ...back, saleId: sold.id, lines: [] }, actor)).toMatchObject({ error: "noItems" });
  });
  it("take the delivery charge back only when the whole online order is cancelled", () => {
    const state = createSampleState();
    const online = state.sales.find((item) => item.orderId)!;
    const after = ok(returnSale({ ...state, sales: state.sales.map((item) => (item === online ? { ...item, fee: 3000, total: item.total + 3000, paid: { cash: item.total + 3000, upi: 0 } } : item)) }, { ...back, saleId: online.id, cancel: true, lines: [] }, actor)).state;
    expect(after.sales[0]).toMatchObject({ fee: -3000, total: -(online.total + 3000) });
  });
});

describe("checkout", () => {
  it("reads discounts and parts as exact money", () => {
    expect(settle(37500, { ...newCheckout, discount: "10", percent: true })).toMatchObject({ discount: 3750, total: 33750, paid: { cash: 33750, upi: 0 }, problem: null });
    expect(settle(37500, { ...newCheckout, way: "both", cash: "100" }).paid).toEqual({ cash: 10000, upi: 27500 });
    expect(settle(37500, { ...newCheckout, way: "later", now: "75", customerId: "k1" })).toMatchObject({ credit: 30000, customerId: "k1", problem: null });
  });
  it("says what is wrong", () => {
    const problem = (change: Partial<typeof newCheckout>) => settle(37500, { ...newCheckout, ...change }).problem?.field;
    expect(problem({ discount: "400" })).toBe("discount");
    expect(problem({ discount: "101", percent: true })).toBe("discount");
    expect(problem({ way: "both", cash: "400" })).toBe("cash");
    expect(problem({ way: "later", now: "x", customerId: "k1" })).toBe("now");
    expect(problem({ way: "later" })).toBe("customer");
  });
});

it("makes sample bills whose parts add up", () => {
  const state = createSampleState();
  for (const item of salesIn(state, ALL, rangeOf("month"))) {
    expect(item.lines.reduce((sum, line) => sum + lineNet(line), item.fee)).toBe(item.total);
    expect(creditOf(item) === 0 || item.customerId !== null).toBe(true);
  }
  expect(new Set(state.sales.map((item) => item.number)).size).toBe(state.sales.length);
  expect(moneyToCollect(state).total).toBeGreaterThan(0);
});
