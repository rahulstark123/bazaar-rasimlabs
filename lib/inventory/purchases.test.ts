import { describe, expect, it } from "vitest";
import { gstinCheck, isGstin, stateName } from "@/lib/gstin";
import { freeStock, indexStock, sell, stockIn, type Outcome, type State } from "@/lib/inventory/model";
import { purchaseSchema, vendorSchema } from "@/lib/inventory/purchase-schema";
import {
  billStatus, billTotals, cancelBill, cancelPayment, landedCost, lineAmounts, moveOrder, orderStatus, payVendor, saveBill, saveOrder, saveVendor,
  sumDues, vendorAccount, vendorBalance, vendorDues, type BillInput,
} from "@/lib/inventory/purchases";
import { createSampleState } from "@/lib/inventory/sample";
import { addDays, daysAgoKey } from "@/lib/inventory/time";

const state = createSampleState();
const actor = { by: "Test", at: new Date().toISOString() };
const today = daysAgoKey(0);
const [main] = state.shops;
const gupta = state.vendors.find((vendor) => vendor.name === "Gupta Traders")!;
const bakery = state.vendors.find((vendor) => vendor.name === "Raju Bakery")!;
const rice = state.products.find((product) => product.name === "Basmati rice")!.variants[0];
const bulb = state.products.find((product) => product.name.startsWith("LED"))!.variants[0];
const stock = (from: State, variantId: string) => stockIn(indexStock(from.entries), from.shops, variantId, main.id);
const must = (outcome: Outcome) => {
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome;
};
const line = { variantId: rice.id, quantity: 10_000, free: 1_000, rate: 9_000, discount: 250, gst: 5 };
const bill: BillInput = { kind: "bill", number: "T-1", vendorId: gupta.id, shopId: main.id, orderId: null, date: today, due: today, gstMode: "extra", lines: [line], amount: 0, charges: 0, discount: 0, round: true, updateCost: true, note: "" };

describe("GSTIN", () => {
  it("checks the last character and the state", () => {
    expect(isGstin("27AAPFU0939F1ZV")).toBe(true);
    expect(isGstin("27AAPFU0939F1ZW")).toBe(false);
    expect(isGstin(`99AAAAA0000A1Z${gstinCheck("99AAAAA0000A1Z")}`)).toBe(false);
    expect(stateName(gupta.gstin)).toBe("Bihar");
  });
});

describe("bill sums", () => {
  it("adds GST on top, or finds it inside the price", () => {
    expect(lineAmounts(line, "extra")).toEqual({ taxable: 87_750, tax: 4_388, total: 92_138 });
    expect(lineAmounts({ ...line, quantity: 1000, rate: 10_500, discount: 0 }, "included")).toEqual({ taxable: 10_000, tax: 500, total: 10_500 });
    expect(lineAmounts(line, "none").tax).toBe(0);
  });
  it("adds charges, takes off discount and rounds to a rupee", () => {
    expect(billTotals([line], "extra", { charges: 5_000, discount: 1_000, round: true })).toMatchObject({ roundOff: -38, total: 96_100 });
    expect(billTotals([line], "extra", { charges: 0, discount: 0, round: false })).toMatchObject({ roundOff: 0, total: 92_138 });
  });
  it("spreads the cost over free goods", () => {
    expect(landedCost({ ...line, discount: 0, gst: 0 }, "none")).toBe(8_182);
  });
});

describe("bills and stock", () => {
  it("adds bought and free goods, the balance and the new cost", () => {
    const { state: next, id } = must(saveBill(state, bill, actor));
    expect(stock(next, rice.id)).toBe(stock(state, rice.id) + 11_000);
    expect(vendorBalance(next, gupta.id)).toBe(vendorBalance(state, gupta.id) + 92_100);
    expect(next.products.flatMap((product) => product.variants).find((variant) => variant.id === rice.id)!.cost).toBe(8_376);
    const back = must(cancelBill(next, id, "Wrong bill", actor)).state;
    expect(stock(back, rice.id)).toBe(stock(state, rice.id));
    expect(vendorBalance(back, gupta.id)).toBe(vendorBalance(state, gupta.id));
    expect(saveBill(back, bill, actor).ok).toBe(true);
  });
  it("refuses the same bill twice and an empty amount", () => {
    const { state: next } = must(saveBill(state, bill, actor));
    expect(saveBill(next, { ...bill, number: "t-1" }, actor)).toMatchObject({ error: "billTwice" });
    expect(saveBill(state, { ...bill, lines: [] }, actor)).toMatchObject({ error: "badAmount" });
  });
  it("cannot cancel a bill whose goods are sold", () => {
    const { state: next, id } = must(saveBill(state, bill, actor));
    const sold = must(sell(next, { shopId: main.id, payment: "cash", lines: [{ variantId: rice.id, quantity: stockIn(freeStock(next), next.shops, rice.id, main.id) - 1000 }] }, actor)).state;
    expect(cancelBill(sold, id, "Test", actor)).toMatchObject({ error: "alreadySold" });
  });
  it("takes returned goods out and lowers the balance", () => {
    const next = must(saveBill(state, { ...bill, kind: "return", lines: [{ ...line, free: 0 }] }, actor)).state;
    expect(stock(next, rice.id)).toBe(stock(state, rice.id) - 10_000);
    expect(vendorBalance(next, gupta.id)).toBe(vendorBalance(state, gupta.id) - 92_100);
    expect(saveBill(state, { ...bill, kind: "return", lines: [{ ...line, quantity: 9_999_000 }] }, actor)).toMatchObject({ error: "notEnough" });
  });
});

describe("payments", () => {
  it("settles the oldest bill first and keeps dues equal to the balance", () => {
    const dues = vendorDues(state, gupta.id);
    expect(dues.map((due) => [due.bill?.number, due.left])).toEqual([["GT-118", 274_000], ["GT-131", 231_000]]);
    expect(dues[0].days).toBe(-7);
    expect(sumDues(dues)).toBe(vendorBalance(state, gupta.id));
    expect(billStatus(dues[0].bill!, dues)).toEqual({ status: "overdue", left: 274_000 });
  });
  it("settles the bill it was paid for, and gives the rest to the oldest", () => {
    const { bill: newer } = vendorDues(state, gupta.id)[1];
    const pay = (amount: number) => must(payVendor(state, { vendorId: gupta.id, billId: newer!.id, amount, mode: "cash", date: today, reference: "" }, actor)).state;
    const left = (from: State) => vendorDues(from, gupta.id).map((due) => [due.bill?.number, due.left]);
    expect(left(pay(100_000))).toEqual([["GT-118", 274_000], ["GT-131", 131_000]]);
    expect(left(pay(250_000))).toEqual([["GT-118", 255_000]]);
    const cancelled = must(cancelBill(pay(100_000), newer!.id, "Test", actor)).state;
    expect(left(cancelled)).toEqual([["GT-118", 174_000]]);
  });
  it("keeps extra money as an advance, and can be cancelled", () => {
    const { state: next, id } = must(payVendor(state, { vendorId: bakery.id, billId: null, amount: 50_000, mode: "cash", date: today, reference: "" }, actor));
    expect(vendorBalance(next, bakery.id)).toBe(-50_000);
    expect(vendorDues(next, bakery.id)).toEqual([]);
    expect(vendorBalance(must(cancelPayment(next, id, "Test", actor)).state, bakery.id)).toBe(0);
  });
  it("shows a running balance", () => {
    expect(vendorAccount(state, gupta.id).map((row) => row.balance)).toEqual([505_000, 274_000, 1_074_000, 450_000]);
  });
});

describe("orders", () => {
  it("goes from draft to partly received to received", () => {
    const made = must(saveOrder(state, { vendorId: gupta.id, shopId: main.id, expected: null, note: "", lines: [{ variantId: rice.id, quantity: 20_000, rate: null }] }, actor));
    const status = (from: State) => orderStatus(from, from.orders.find((order) => order.id === made.id)!);
    expect(status(made.state)).toBe("draft");
    const sent = must(moveOrder(made.state, made.id, "ordered")).state;
    const first = must(saveBill(sent, { ...bill, orderId: made.id }, actor)).state;
    expect(status(first)).toBe("partly");
    expect(moveOrder(first, made.id, "cancelled").ok).toBe(false);
    expect(status(must(moveOrder(first, made.id, "closed")).state)).toBe("closed");
    expect(status(must(saveBill(first, { ...bill, number: "T-2", orderId: made.id }, actor)).state)).toBe("received");
  });
  it("remembers what a vendor sells", () => {
    const next = must(saveOrder(state, { vendorId: bakery.id, shopId: main.id, expected: null, note: "", lines: [{ variantId: bulb.id, quantity: 1000, rate: null }] }, actor)).state;
    expect(next.vendors.find((vendor) => vendor.id === bakery.id)!.productIds).toHaveLength(2);
  });
});

describe("forms", () => {
  const vendor = { name: "New Vendor", contact: "", phone: "", gstin: "", address: "", city: "", productIds: [], termDays: "15", opening: "1,200", openingSide: "advance", upi: "", account: "", ifsc: "", note: "" };
  it("needs only a name, and keeps an advance as a negative balance", () => {
    const parsed = vendorSchema.parse(vendor);
    expect(parsed).toMatchObject({ termDays: 15, opening: -120_000 });
    expect(saveVendor(state, { ...parsed, name: "gupta traders" }, undefined)).toMatchObject({ error: "vendorTwice" });
    expect(vendorSchema.safeParse({ ...vendor, gstin: "10AAAAA0000A1ZX", account: "123456789" }).error?.issues.map((issue) => issue.path[0])).toEqual(["gstin", "ifsc"]);
  });
  it("finds mistakes in a bill", () => {
    const form = {
      vendorId: gupta.id, shopId: main.id, number: "", date: today, due: addDays(today, -1), gstMode: "extra", withItems: true, amount: "", charges: "", discount: "",
      round: true, updateCost: true, paid: "", payMode: "cash", note: "", lines: [{ variantId: bulb.id, quantity: "1.5", free: "", rate: "", discount: "", gst: "5" }],
    };
    const paths = (input: unknown) => purchaseSchema("bill", () => true).safeParse(input).error?.issues.map((issue) => issue.path.join("."));
    expect(paths(form)).toEqual(["due", "lines.0.quantity", "lines.0.rate"]);
    expect(paths({ ...form, due: today, withItems: false })).toEqual(["amount"]);
    expect(paths({ ...form, date: addDays(today, 1), due: addDays(today, 1) })).toContain("date");
  });
});
