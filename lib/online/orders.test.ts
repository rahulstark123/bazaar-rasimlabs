import { describe, expect, it } from "vitest";
import { freeStock, indexStock, recordStock, sell, stockIn, type Outcome, type State } from "@/lib/inventory/model";
import { ONE } from "@/lib/inventory/quantity";
import { createSampleState } from "@/lib/inventory/sample";
import { moveWebOrder, payWebOrder, placeWebOrder, type WebOrderInput } from "@/lib/online/orders";
import { saveOnline } from "@/lib/online/shop";

const base = createSampleState();
const [main] = base.shops;
const bulb = base.products.find((item) => item.name === "LED bulb, 9 W")!.variants[0];
const actor = { by: "Asha", at: "2026-12-16T06:00:00.000Z" };
const must = (outcome: Outcome) => {
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome.state;
};
const order = (change: Partial<WebOrderInput> = {}): WebOrderInput => ({ shopId: main.id, way: "pickup", name: "Ravi", phone: "+919876543210", address: "", note: "", payment: "cash", cart: { [bulb.id]: 2 * ONE }, ...change });
const place = (state: State, change?: Partial<WebOrderInput>) => placeWebOrder(state, order(change), actor.at);
const onShelf = (state: State) => stockIn(indexStock(state.entries), state.shops, bulb.id, main.id);
const free = (state: State) => stockIn(freeStock(state), state.shops, bulb.id, main.id);

describe("placing an order", () => {
  it("keeps goods aside without moving stock", () => {
    const next = must(place(base));
    expect(onShelf(next)).toBe(onShelf(base));
    expect(free(next)).toBe(free(base) - 2 * ONE);
    expect(next.webOrders[0]).toMatchObject({ status: "new", total: 19_800, paid: false });
  });
  it("never promises the same goods twice, online or at the counter", () => {
    const next = must(place(base));
    expect(place(next)).toMatchObject({ error: "notEnough" });
    expect(sell(next, { shopId: main.id, paid: "cash", lines: [{ variantId: bulb.id, quantity: 2 * ONE }] }, actor)).toMatchObject({ error: "notEnough" });
  });
  it("checks pause, ways, quantity and the smallest delivery", () => {
    expect(place(must(saveOnline(base, main.id, { paused: true })))).toMatchObject({ error: "shopPaused" });
    expect(place(must(saveOnline(base, main.id, { delivery: false })), { way: "delivery" })).toMatchObject({ error: "wayOff" });
    expect(place(base, { cart: { [bulb.id]: 1500 } })).toMatchObject({ error: "badQuantity" });
    expect(place(base, { cart: { [bulb.id]: -ONE } })).toMatchObject({ error: "badQuantity" });
    expect(place(base, { cart: {} })).toMatchObject({ error: "emptySale" });
    expect(place(base, { way: "delivery", cart: { [bulb.id]: ONE } })).toMatchObject({ error: "belowMinimum" });
  });
});

describe("moving an order", () => {
  const placed = must(place(base));
  const { id } = placed.webOrders[0];
  const move = (state: State, to: Parameters<typeof moveWebOrder>[2]) => moveWebOrder(state, id, to, actor, "Reason");
  it("gives goods back when rejected or cancelled", () => {
    expect(free(must(move(placed, "rejected")))).toBe(free(base));
    expect(free(must(move(must(move(placed, "accepted")), "cancelled")))).toBe(free(base));
  });
  it("goes forward only", () => {
    expect(move(placed, "packed")).toMatchObject({ error: "orderMoved" });
    const packed = must(move(must(move(placed, "accepted")), "packed"));
    expect(move(packed, "accepted")).toMatchObject({ error: "orderMoved" });
    expect(move(packed, "rejected")).toMatchObject({ error: "orderMoved" });
    expect(move(must(move(packed, "cancelled")), "ready")).toMatchObject({ error: "orderMoved" });
  });
  it("needs the money, then lowers stock and counts the sale once", () => {
    const accepted = must(move(placed, "accepted"));
    expect(move(accepted, "completed")).toMatchObject({ error: "notPaid" });
    const done = must(move(must(payWebOrder(accepted, id, "upi")), "completed"));
    expect(onShelf(done)).toBe(onShelf(base) - 2 * ONE);
    expect(free(done)).toBe(onShelf(done));
    expect(done.sales[0]).toMatchObject({ paid: { cash: 0, upi: 19800 }, total: 19_800 });
    expect(move(done, "completed")).toMatchObject({ error: "orderMoved" });
  });
  it("does not complete when goods were damaged meanwhile", () => {
    const paid = must(payWebOrder(must(move(placed, "accepted")), id, "cash"));
    const broken = must(recordStock(paid, { variantId: bulb.id, shopId: main.id, kind: "damage", quantity: 2 * ONE, reason: "Broken" }, actor));
    expect(move(broken, "completed")).toMatchObject({ error: "notEnough" });
    expect(free(broken)).toBe(0);
  });
});
