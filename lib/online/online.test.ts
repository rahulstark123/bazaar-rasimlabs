import { describe, expect, it } from "vitest";
import { ONE } from "@/lib/inventory/quantity";
import { addShop, indexStock } from "@/lib/inventory/model";
import { createSampleState } from "@/lib/inventory/sample";
import { checkoutSchema, onlineSchema } from "@/lib/online/schema";
import { cartTotals, catalogue, newOnlineShop, readCart, saveOnline, stepCart } from "@/lib/online/shop";
import { whatsappLink } from "@/lib/whatsapp";

const state = createSampleState();
const index = indexStock(state.entries);
const [main, station] = state.shops;
const product = (name: string) => state.products.find((item) => item.name === name)!;
const rice = product("Basmati rice").variants[0];
const bulb = product("LED bulb, 9 W").variants[0];

describe("shop page", () => {
  it("never carries cost price or exact stock", () => {
    const text = JSON.stringify(catalogue(state, index, main));
    for (const secret of ["cost", "lowAt", "quantity", "sku"]) expect(text).not.toContain(secret);
  });
  it("shows only goods this shop has had, less hidden ones", () => {
    const added = addShop(state, { name: "New", city: "Gaya" });
    if (!added.ok) throw new Error();
    expect(catalogue(added.state, index, added.state.shops[2])).toEqual([]);
    const hidden = { ...main, online: { ...main.online, hidden: [product("Toor dal").id] } };
    expect(catalogue(state, index, hidden).map((item) => item.name)).not.toContain("Toor dal");
  });
  it("gives every shop a different, allowed address", () => {
    const taken = state.shops.map((shop) => shop.online.code);
    expect(new Set(taken).size).toBe(2);
    expect(newOnlineShop("Sharma General Store", taken)).toMatchObject({ slug: "sharma-general-store", live: false });
    expect(newOnlineShop("दुकान", taken).slug).toBe("shop");
    expect(saveOnline(state, main.id, { slug: station.online.slug }).ok).toBe(true);
    expect(saveOnline(state, main.id, { slug: "a b" })).toMatchObject({ error: "slug" });
    expect(saveOnline(state, main.id, { pickup: false, delivery: false })).toMatchObject({ error: "noWay" });
  });
});

describe("cart", () => {
  it("adds one, then halves for loose goods, and removes at zero", () => {
    let cart = stepCart(state, index, main, {}, rice.id, 1);
    expect(cart[rice.id]).toBe(ONE);
    cart = stepCart(state, index, main, cart, rice.id, 1);
    expect(cart[rice.id]).toBe(1500);
    expect(readCart(state, index, main, cart)[0].total).toBe(16_500);
    for (let taps = 0; taps < 3; taps++) cart = stepCart(state, index, main, cart, rice.id, -1);
    expect(cart).toEqual({});
  });
  it("stops at what the shop has and notices an old cart", () => {
    let cart = {};
    for (let taps = 0; taps < 10; taps++) cart = stepCart(state, index, main, cart, bulb.id, 1);
    expect(cart).toEqual({ [bulb.id]: 3 * ONE });
    expect(readCart(state, index, main, { [bulb.id]: 9 * ONE, gone: ONE })).toMatchObject([{ short: true }]);
  });
  it("works out delivery", () => {
    const lines = (quantity: number) => readCart(state, index, main, { [rice.id]: quantity });
    expect(cartTotals(lines(ONE), main.online, "delivery")).toEqual({ goods: 11_000, fee: 3_000, total: 14_000, missing: 4_000 });
    expect(cartTotals(lines(5 * ONE), main.online, "delivery")).toMatchObject({ fee: 0, missing: 0 });
    expect(cartTotals(lines(ONE), main.online, "pickup")).toMatchObject({ fee: 0, missing: 0 });
  });
});

describe("forms", () => {
  it("needs an address only for delivery", () => {
    const form = { way: "pickup", name: "Asha", phone: "98765 43210", address: "", note: "", payment: "cash" };
    expect(checkoutSchema.safeParse(form).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...form, way: "delivery" }).error?.issues[0].path).toEqual(["address"]);
  });
  it("keeps free delivery off when empty", () => {
    const form = { slug: "My-Shop", tagline: "", hours: "", address: "", phone: "", pickup: true, delivery: true, area: "", fee: "30", freeFrom: "", minimum: "" };
    expect(onlineSchema.parse(form)).toMatchObject({ slug: "my-shop", fee: 3000, freeFrom: null, minimum: 0 });
  });
  it("never opens a chat with a made-up number", () => {
    expect(whatsappLink("+919000000011", "Hi")).toBe("https://wa.me/?text=Hi");
    expect(whatsappLink("+919876543210")).toBe("https://wa.me/919876543210");
  });
});
