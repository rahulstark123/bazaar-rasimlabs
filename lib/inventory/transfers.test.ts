import { describe, expect, it } from "vitest";
import { freeStock, indexStock, stockIn, type Outcome, type State } from "@/lib/inventory/model";
import { ONE } from "@/lib/inventory/quantity";
import { createSampleState } from "@/lib/inventory/sample";
import { cancelTransfer, missingIn, onTheWay, receiveTransfer, sendTransfer, type TransferInput } from "@/lib/inventory/transfers";
import { placeWebOrder } from "@/lib/online/orders";

const base = createSampleState();
const [main, station] = base.shops;
const pick = (name: string) => base.products.find((item) => item.name === name)!.variants[0].id;
const rice = pick("Basmati rice");
const soap = pick("Bath soap, pack of 4");
const actor = { by: "Asha", at: "2026-12-16T06:00:00.000Z" };
const must = (outcome: Outcome) => {
  if (!outcome.ok) throw new Error(outcome.error);
  return outcome.state;
};
const stock = (state: State, variantId: string, shopId: string) => stockIn(indexStock(state.entries), state.shops, variantId, shopId);
const send = (state: State, change: Partial<TransferInput> = {}) => sendTransfer(state, { fromId: main.id, toId: station.id, note: "", lines: [{ variantId: rice, quantity: 2500 }, { variantId: soap, quantity: 4 * ONE }], ...change }, actor);

describe("sending", () => {
  it("takes goods out of the first shop only", () => {
    const next = must(send(base));
    expect(stock(next, rice, main.id)).toBe(stock(base, rice, main.id) - 2500);
    expect(stock(next, rice, station.id)).toBe(stock(base, rice, station.id));
    expect(onTheWay(next, new Set([rice]), station.id)).toBe(onTheWay(base, new Set([rice]), station.id) + 2500);
  });
  it("refuses the same shop, no goods, wrong amounts and more than there is", () => {
    expect(send(base, { toId: main.id })).toMatchObject({ error: "sameShop" });
    expect(send(base, { lines: [] })).toMatchObject({ error: "noItems" });
    expect(send(base, { lines: [{ variantId: soap, quantity: 1500 }] })).toMatchObject({ error: "wholeOnly" });
    expect(send(base, { lines: [{ variantId: rice, quantity: -ONE }] })).toMatchObject({ error: "badQuantity" });
    const all = stockIn(freeStock(base), base.shops, rice, main.id);
    expect(send(base, { lines: [{ variantId: rice, quantity: all }, { variantId: rice, quantity: 1 }] })).toMatchObject({ error: "notEnough" });
  });
  it("leaves goods kept aside for an online order", () => {
    const all = stockIn(freeStock(base), base.shops, soap, main.id);
    const ordered = must(placeWebOrder(base, { shopId: main.id, way: "pickup", name: "Ravi", phone: "", address: "", note: "", payment: "cash", cart: { [soap]: ONE } }, actor.at));
    expect(send(ordered, { lines: [{ variantId: soap, quantity: all }] })).toMatchObject({ error: "notEnough" });
  });
});

describe("receiving", () => {
  const sent = must(send(base));
  const { id } = sent.transfers[0];
  const receive = (state: State, riceGot: number, loss: "lost" | "stayed" | null = null) => receiveTransfer(state, id, { received: { [rice]: riceGot, [soap]: 4 * ONE }, loss, reason: "Torn bag" }, actor);
  it("adds everything to the second shop, once", () => {
    const done = must(receive(sent, 2500, "lost"));
    expect(stock(done, rice, station.id)).toBe(stock(base, rice, station.id) + 2500);
    expect(done.transfers[0]).toMatchObject({ status: "received", loss: null, reason: "" });
    expect(receive(done, 2500)).toMatchObject({ error: "transferMoved" });
    expect(cancelTransfer(done, id, "Test", actor)).toMatchObject({ error: "transferMoved" });
  });
  it("asks where the rest is, and never takes more than was sent", () => {
    expect(receive(sent, 2000)).toMatchObject({ error: "whereIsRest" });
    expect(receive(sent, 3000)).toMatchObject({ error: "moreThanSent" });
    expect(receive(sent, NaN)).toMatchObject({ error: "badQuantity" });
  });
  it("records lost goods, or puts back what never left", () => {
    const lost = must(receive(sent, 2000, "lost"));
    expect(missingIn(lost.transfers[0])).toHaveLength(1);
    expect(stock(lost, rice, main.id)).toBe(stock(base, rice, main.id) - 2500);
    expect(stock(must(receive(sent, 2000, "stayed")), rice, main.id)).toBe(stock(base, rice, main.id) - 2000);
  });
  it("gives everything back when cancelled", () => {
    const back = must(cancelTransfer(sent, id, "Wrong shop", actor));
    expect(stock(back, rice, main.id)).toBe(stock(base, rice, main.id));
    expect(stock(back, soap, main.id)).toBe(stock(base, soap, main.id));
  });
});
