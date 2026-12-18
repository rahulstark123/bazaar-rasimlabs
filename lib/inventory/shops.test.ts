import { describe, expect, it } from "vitest";
import { ALL, indexStock, stockIn, type Actor } from "@/lib/inventory/model";
import { vendorBalance } from "@/lib/inventory/purchases";
import { createSampleState } from "@/lib/inventory/sample";
import { deleteShop, renameShop, shopContents } from "@/lib/inventory/shops";
import { sendTransfer } from "@/lib/inventory/transfers";

const actor: Actor = { by: "Test", at: new Date().toISOString() };
const state = createSampleState();
const [first, second] = state.shops;
const remove = (from = state, id = first.id) => {
  const outcome = deleteShop(from, id, actor);
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome.state;
};

describe("a shop", () => {
  it("is renamed without changing its link", () => {
    const outcome = renameShop(state, first.id, { name: "New name", city: "Gaya" });
    expect(outcome.ok && outcome.state.shops[0]).toEqual({ ...first, name: "New name", city: "Gaya" });
  });
  it("is deleted with everything in it", () => {
    for (const shop of state.shops) {
      expect(shopContents(state, shop.id).sales).toBeGreaterThan(0);
      const after = remove(state, shop.id);
      expect(JSON.stringify(after)).not.toContain(`"${shop.id}"`);
      expect(after.products).toEqual(state.products);
    }
  });
  it("leaves the other shop's records and what is owed to vendors as they were", () => {
    const after = remove();
    expect(after.sales).toEqual(state.sales.filter((sale) => sale.shopId === second.id));
    for (const vendor of state.vendors) expect(vendorBalance(after, vendor.id)).toBe(vendorBalance(state, vendor.id));
  });
  it("gives back goods that were on the way to it", () => {
    const variantId = state.products[0].variants[0].id;
    const sent = sendTransfer(state, { fromId: second.id, toId: first.id, note: "", lines: [{ variantId, quantity: 1000 }] }, actor);
    if (!sent.ok) throw new Error(sent.error);
    const stock = (from: typeof state) => stockIn(indexStock(from.entries), from.shops, variantId, second.id);
    expect(stock(sent.state)).toBe(stock(state) - 1000);
    expect(stock(remove(sent.state))).toBeGreaterThanOrEqual(stock(state));
  });
  it("does not turn its own payment code into one for every shop", () => {
    const account = { ...state.pay.accounts[0], shopIds: [first.id] };
    expect(remove({ ...state, pay: { ...state.pay, accounts: [account] } }).pay.accounts).toEqual([]);
  });
  it("is kept when it is the only one", () => {
    expect(deleteShop(remove(), second.id, actor)).toEqual({ ok: false, error: "lastShop" });
  });
  it("never gives the same number twice afterwards", () => {
    const after = remove(state, second.id);
    const variantId = state.products[0].variants[0].id;
    const shop = { ...second, id: "h999" };
    const outcome = sendTransfer({ ...after, shops: [...after.shops, shop], transfers: state.transfers.slice(-1).map((item) => ({ ...item, number: "T-140" })) }, { fromId: first.id, toId: shop.id, note: "", lines: [{ variantId, quantity: 1000 }] }, actor);
    expect(outcome.ok && outcome.state.transfers.some((item) => item.number === "T-141")).toBe(true);
    expect(stockIn(indexStock(after.entries), after.shops, variantId, ALL)).toBeGreaterThan(0);
  });
});
